import { Button, FieldError, Form, Input, Label, Surface, TextField } from '@heroui/react'
import { useEffect, useRef, useState } from 'react'
import { getCountries, isPossiblePhoneNumber } from 'react-phone-number-input'
import { PhoneInput } from '@/components/reui/phone-input'

// Web3Forms emails each submission to the address the key was made for. The key
// is meant to be public. Set it in .env.local, and in the host's settings:
// VITE_WEB3FORMS_KEY=your-access-key
const ACCESS_KEY = import.meta.env.VITE_WEB3FORMS_KEY

// The visitor's country, going by the browser's language, such as en-PK.
const region = navigator.language.split('-').pop()
const DEFAULT_COUNTRY = getCountries().includes(region) ? region : 'US'

// One card per question, in the order they first appear.
const CARDS = [
  { id: 'need', title: 'What do you need?' },
  { id: 'size', title: 'How big is the project?' },
  { id: 'name', title: 'What is your name?' },
  { id: 'email', title: 'What is your email?' },
  { id: 'phone', title: 'Enter your phone number' },
]
const LAST_CARD = 'phone'
const FIRST_ORDER = CARDS.map(({ id }) => id)

const NEEDS = ['Website', 'Marketing', 'App']
const SIZES = ['Big', 'Medium', 'Small']

// Pick one of a few answers. The pick is sent with the form as a hidden field.
function Choices({ name, options, value, onChange }) {
  return (
    <div className="grid grid-cols-3 justify-items-stretch gap-3">
      <input type="hidden" name={name} value={value ?? ''} />
      {options.map((option) => (
        <Button
          key={option}
          type="button"
          variant={value === option ? 'primary' : 'secondary'}
          className={value === option ? 'send-button w-full justify-center px-2' : 'w-full justify-center px-2'}
          aria-pressed={value === option}
          onPress={() => onChange(option)}
        >
          {option}
        </Button>
      ))}
    </div>
  )
}

// Spaces alone don't count toward a field's length.
const atLeast = (length, name) => (value) => (value.trim().length < length ? `${name} must be at least ${length} characters` : null)

function Contact() {
  const [status, setStatus] = useState('idle') // idle, sending, sent or failed
  const [phone, setPhone] = useState('')
  const [phoneInvalid, setPhoneInvalid] = useState(false)
  const [resets, setResets] = useState(0) // remounts the phone field, to reset its country
  const [need, setNeed] = useState(null)
  const [size, setSize] = useState(null)
  const [order, setOrder] = useState(FIRST_ORDER) // the card in front is first
  const [appeared, setAppeared] = useState(false) // the cards have dropped in
  const [settled, setSettled] = useState(false) // after that, moves have no stagger
  const formRef = useRef(null)
  const deckRef = useRef(null)

  // The cards drop in as the form scrolls into view.
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setAppeared(true)
        observer.disconnect()
      },
      { threshold: 0.35 }
    )
    observer.observe(deckRef.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!appeared) return
    const timer = setTimeout(() => setSettled(true), 1400)
    return () => clearTimeout(timer)
  }, [appeared])

  // The thank-you message goes away after a few seconds.
  useEffect(() => {
    if (status !== 'sent') return
    const timer = setTimeout(() => setStatus('idle'), 5000)
    return () => clearTimeout(timer)
  }, [status])

  // Also runs on form.reset(), which can't clear these by itself.
  const handleReset = () => {
    setStatus('idle')
    setPhone('')
    setPhoneInvalid(false)
    setResets((count) => count + 1)
    setNeed(null)
    setSize(null)
    setOrder(FIRST_ORDER)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (status === 'sending') return
    // The two pick-one cards can't be checked by the browser.
    const missing = !need ? 'need' : !size ? 'size' : null
    if (missing) {
      bringToFront(missing)
      return
    }
    if (phone && !isPossiblePhoneNumber(phone)) {
      setPhoneInvalid(true)
      return
    }
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    setStatus('sending')

    try {
      if (!ACCESS_KEY) throw new Error('VITE_WEB3FORMS_KEY is not set')
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          ...values,
          access_key: ACCESS_KEY,
          subject: `New ${values.need} enquiry from ${values.name}`,
          from_name: 'cognitiv website',
        }),
        signal: AbortSignal.timeout(15000),
      })
      const result = await response.json()
      if (!response.ok || !result.success) throw new Error(result.message)
      form.reset()
      setStatus('sent')
    } catch (error) {
      // The form keeps what was typed, so nothing is lost.
      console.error(error)
      setStatus('failed')
    }
  }

  const bringToFront = (id) =>
    setOrder((current) => {
      const at = current.indexOf(id)
      return [...current.slice(at), ...current.slice(0, at)]
    })

  // Next brings the card behind it to the front. A card with a bad answer stays.
  const goNext = () => {
    const card = formRef.current?.querySelector(`[data-card="${order[0]}"]`)
    if (!card) return
    for (const field of card.querySelectorAll('input:not([type="hidden"]), textarea')) {
      if (!field.checkValidity()) {
        field.reportValidity()
        return
      }
    }
    setOrder((current) => [...current.slice(1), current[0]])
  }

  // Back brings the card that came before to the front.
  const goBack = () => setOrder((current) => [current[current.length - 1], ...current.slice(0, -1)])

  const isLast = order[0] === LAST_CARD
  const cards = {
    need: <Choices name="need" options={NEEDS} value={need} onChange={setNeed} />,
    size: <Choices name="project_size" options={SIZES} value={size} onChange={setSize} />,
    name: (
      <TextField isRequired name="name" autoComplete="name" maxLength={100} validate={atLeast(2, 'Name')}>
        <Label className="sr-only">Name</Label>
        <Input className="h-9 text-sm" placeholder="John Doe" variant="secondary" />
        <FieldError />
      </TextField>
    ),
    email: (
      <TextField isRequired name="email" type="email" autoComplete="email" maxLength={200}>
        <Label className="sr-only">Email</Label>
        <Input className="h-9 text-sm" placeholder="john@example.com" variant="secondary" />
        <FieldError />
      </TextField>
    ),
    phone: (
      <div className="textfield">
        <label className="sr-only" htmlFor="contact-phone">
          Phone number
        </label>
        <PhoneInput
          key={resets}
          id="contact-phone"
          variant="lg"
          placeholder="Enter phone number"
          defaultCountry={DEFAULT_COUNTRY}
          autoComplete="tel"
          maxLength={40}
          value={phone}
          onChange={(value) => {
            setPhone(value)
            setPhoneInvalid(false)
          }}
          aria-invalid={phoneInvalid || undefined}
          className="w-full rounded-lg *:data-[slot=input]:rounded-e-lg [&_[data-slot=combobox-trigger]]:h-9 [&_[data-slot=combobox-trigger]]:border-0 [&_[data-slot=combobox-trigger]]:bg-default *:data-[slot=input]:border-0 *:data-[slot=input]:bg-default"
          popupClassName="contact-card"
        />
        {/* The number with its country code, such as +923001234567. */}
        <input type="hidden" name="phone" value={phone} />
        {phoneInvalid && (
          <p role="alert" className="text-xs text-danger">
            Enter a valid phone number
          </p>
        )}
      </div>
    ),
  }

  return (
    <section id="contact" aria-labelledby="contact-title" className="relative z-10 flex w-full flex-col items-center">
      <div className="flex w-full max-w-2xl flex-col items-center">
        <h2 id="contact-title" className="mask-b-from-45% mask-b-to-120% text-center text-[min(130px,11vw)] leading-tight font-bold tracking-[-0.04em] whitespace-nowrap">
          Let&rsquo;s Talk
        </h2>
        <p className="mt-1 text-center text-base font-semibold sm:mt-2 sm:text-lg">Tell us about your project.</p>
        <Form
          ref={formRef}
          className="w-full"
          onSubmit={handleSubmit}
          onReset={handleReset}
          // Typing a new message turns "Sent" back into "Send".
          onInput={() => status === 'sent' && setStatus('idle')}
          // A bad answer on a card behind brings that card to the front.
          onInvalidCapture={(event) => {
            const id = event.target.closest('[data-card]')?.dataset.card
            if (id) bringToFront(id)
          }}
          // Enter moves on to the next card, and only the last one sends.
          onKeyDown={(event) => {
            const { target } = event
            if (event.key === 'Enter' && !isLast && target.tagName === 'INPUT' && target.getAttribute('role') !== 'combobox') {
              event.preventDefault()
              goNext()
            }
          }}
        >
          <div ref={deckRef} className="card-deck relative mt-8 h-[17.5rem] w-full sm:mt-10" data-appeared={appeared || undefined} data-settled={settled || undefined}>
            {CARDS.map(({ id, title }) => {
              const place = order.indexOf(id)
              // The next card waits below and the one before it above, so Next and Back
              // are mirror images of each other.
              const position = place === 0 ? 'front' : place === 1 ? 'right' : place === order.length - 1 ? 'left' : 'hidden'
              return (
                // Clicking a card behind brings it to the front.
                <div
                  key={id}
                  data-card={id}
                  data-position={position}
                  className="deck-card absolute inset-x-0 top-0 mx-auto w-[min(24rem,82vw)] data-[position=left]:cursor-pointer data-[position=right]:cursor-pointer"
                  style={{ '--delay': `${Math.min(place, 3) * 130}ms` }}
                  onClick={() => position !== 'front' && bringToFront(id)}
                  aria-hidden={position === 'hidden' || undefined}
                >
                  <Surface inert={position !== 'front'} className="contact-card flex min-h-[13.5rem] flex-col gap-3 rounded-3xl p-5 sm:p-6">
                    <h3 className="mb-5 text-center text-2xl font-bold tracking-[-0.03em] sm:text-3xl">{title}</h3>
                    {cards[id]}
                    <div className="mt-auto flex items-center gap-2">
                      {id !== CARDS[0].id && (
                        <Button type="button" variant="tertiary" onPress={goBack}>
                          Back
                        </Button>
                      )}
                      <div className="ml-auto flex gap-2">
                        {id === LAST_CARD ? (
                          <>
                            <Button type="reset" variant="tertiary" isDisabled={status === 'sending'}>
                              Clear
                            </Button>
                            <Button type="submit" className="send-button" isPending={status === 'sending'}>
                              {status === 'sending' ? 'Sending…' : status === 'sent' ? 'Sent' : 'Send'}
                            </Button>
                          </>
                        ) : (
                          <Button type="button" className="send-button" isDisabled={(id === 'need' && !need) || (id === 'size' && !size)} onPress={goNext}>
                            Next
                          </Button>
                        )}
                      </div>
                    </div>
                  </Surface>
                </div>
              )
            })}
          </div>

          {/* Where the visitor is in the form. A dot jumps to its card. */}
          <div className="-mt-1 flex justify-center gap-2" role="group" aria-label="Form progress">
            {CARDS.map(({ id, title }) => (
              <button
                key={id}
                type="button"
                aria-label={title}
                aria-current={order[0] === id || undefined}
                onClick={() => bringToFront(id)}
                className="h-1.5 w-1.5 cursor-pointer rounded-full bg-[#2563eb]/25 transition-[width,background-color] duration-300 aria-[current]:w-4 aria-[current]:bg-[#2563eb]"
              />
            ))}
          </div>

          {/* A trap for spam bots. People never see it, so only a bot ticks it. */}
          <input type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

          {/* Always on the page, so screen readers hear it change. */}
          <p role="status" className="mt-4 text-center text-sm font-semibold empty:hidden">
            {status === 'sent' && 'Thanks, your message has been sent. We’ll get back to you soon.'}
            {status === 'failed' && 'Sorry, your message couldn’t be sent. Please try again.'}
          </p>
        </Form>
      </div>
    </section>
  )
}

export default Contact
