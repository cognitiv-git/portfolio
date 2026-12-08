import { Button, ComboBox, Description, FieldError, Fieldset, Form, Input, Label, ListBox, Surface, TextArea, TextField } from '@heroui/react'
import { useState } from 'react'
import { getCountries, isPossiblePhoneNumber } from 'react-phone-number-input'
import { PhoneInput } from '@/components/reui/phone-input'
import Section from '../components/Section'

// Web3Forms emails each submission to the address the key was made for. The key
// is meant to be public. Set it in .env.local, and in the host's settings:
// VITE_WEB3FORMS_KEY=your-access-key
const ACCESS_KEY = import.meta.env.VITE_WEB3FORMS_KEY

const SERVICES = ['UI/UX Design', 'Marketing & PR', 'Other'].map((name) => ({ id: name, name }))

// The visitor's country, going by the browser's language, such as en-PK.
const region = navigator.language.split('-').pop()
const DEFAULT_COUNTRY = getCountries().includes(region) ? region : 'US'

// A dropdown that can be searched by typing.
function SearchSelect({ label, placeholder, options, ...props }) {
  return (
    <ComboBox fullWidth defaultItems={options} {...props}>
      <Label>{label}</Label>
      <ComboBox.InputGroup>
        <Input placeholder={placeholder} variant="secondary" />
        <ComboBox.Trigger />
      </ComboBox.InputGroup>
      {/* Always below the field, never flipped above it. */}
      <ComboBox.Popover className="contact-card" placement="bottom" shouldFlip={false}>
        <ListBox>
          {(option) => (
            <ListBox.Item id={option.id} textValue={option.name}>
              {option.name}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          )}
        </ListBox>
      </ComboBox.Popover>
      <FieldError />
    </ComboBox>
  )
}

// Spaces alone don't count toward a field's length.
const atLeast = (length, name) => (value) => (value.trim().length < length ? `${name} must be at least ${length} characters` : null)

function Contact() {
  const [status, setStatus] = useState('idle') // idle, sending, sent or failed
  const [phone, setPhone] = useState('')
  const [phoneInvalid, setPhoneInvalid] = useState(false)
  const [resets, setResets] = useState(0) // remounts the phone field, to reset its country
  const [budget, setBudget] = useState('')
  const [service, setService] = useState(null)

  // Also runs on form.reset(), which can't clear these by itself.
  const handleReset = () => {
    setStatus('idle')
    setPhone('')
    setPhoneInvalid(false)
    setResets((count) => count + 1)
    setBudget('')
    setService(null)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (status === 'sending') return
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
          subject: `New project enquiry from ${values.name}`,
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

  return (
    <Section id="contact" aria-labelledby="contact-title" className="min-h-0! pt-8! pb-16! md:pt-20! md:pb-48!">
      <div className="relative z-10 flex w-full max-w-2xl flex-col items-center">
        <h2 id="contact-title" className="mask-b-from-45% mask-b-to-120% text-center text-[min(130px,11vw)] leading-tight font-bold tracking-[-0.04em] whitespace-nowrap">
          Let&rsquo;s Talk
        </h2>
        <p className="mt-1 text-center text-base sm:mt-2 sm:text-lg">Tell us about your project.</p>
        <Surface className="contact-card mt-5 w-full rounded-2xl p-4 sm:mt-10 sm:rounded-3xl sm:p-8">
          <Form
            onSubmit={handleSubmit}
            onReset={handleReset}
            // Typing a new message turns "Sent" back into "Send".
            onInput={() => status === 'sent' && setStatus('idle')}
          >
            <Fieldset className="w-full">
              <Fieldset.Legend className="w-full text-center text-base sm:text-lg">Enter your details</Fieldset.Legend>
              <Fieldset.Group className="mt-4 grid gap-2.5 space-y-0! sm:mt-8 sm:gap-4 sm:grid-cols-2">
                <TextField isRequired name="name" autoComplete="name" maxLength={100} validate={atLeast(2, 'Name')}>
                  <Label>Name</Label>
                  <Input placeholder="John Doe" variant="secondary" />
                  <FieldError />
                </TextField>
                <TextField isRequired name="email" type="email" autoComplete="email" maxLength={200}>
                  <Label>Email</Label>
                  <Input placeholder="john@example.com" variant="secondary" />
                  <FieldError />
                </TextField>
                <div className="textfield">
                  <label className="label" htmlFor="contact-phone">
                    Phone Number (optional)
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
                <TextField name="company" autoComplete="organization" maxLength={150}>
                  <Label>Company or brand (optional)</Label>
                  <Input placeholder="Acme Studio" variant="secondary" />
                </TextField>
                <SearchSelect label="Service" placeholder="Choose a service" options={SERVICES} isRequired name="service" formValue="key" onSelectionChange={setService} />
                <TextField name="budget" inputMode="numeric" maxLength={12} value={budget} onChange={(value) => setBudget(value.replace(/[^0-9]/g, ''))}>
                  <Label>Budget in USD (optional)</Label>
                  <Input placeholder="1500" variant="secondary" />
                </TextField>
                {service === 'Other' && (
                  <TextField isRequired className="sm:col-span-2" name="other_service" maxLength={200} validate={atLeast(2, 'Description')}>
                    <Label>Describe what you need</Label>
                    <Input placeholder="The service you're looking for" variant="secondary" />
                    <FieldError />
                  </TextField>
                )}
                <TextField isRequired className="sm:col-span-2" name="message" maxLength={3000} validate={atLeast(10, 'Project details')}>
                  <Label>Project details</Label>
                  <TextArea className="min-h-20 resize-y sm:min-h-32" placeholder="Tell us what you need..." variant="secondary" />
                  <Description>Minimum 10 characters</Description>
                  <FieldError />
                </TextField>
              </Fieldset.Group>

              {/* A trap for spam bots. People never see it, so only a bot ticks it. */}
              <input type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

              <Fieldset.Actions>
                <Button type="submit" className="send-button" isPending={status === 'sending'}>
                  {status === 'sending' ? 'Sending…' : status === 'sent' ? 'Sent' : 'Send'}
                </Button>
                <Button type="reset" variant="tertiary" isDisabled={status === 'sending'}>
                  Clear
                </Button>
              </Fieldset.Actions>

              {/* Always on the page, so screen readers hear it change. */}
              <p role="status" className="text-sm font-semibold empty:-mt-6">
                {status === 'sent' && 'Thanks, your message has been sent. We’ll get back to you soon.'}
                {status === 'failed' && 'Sorry, your message couldn’t be sent. Please try again.'}
              </p>
            </Fieldset>
          </Form>
        </Surface>
      </div>
    </Section>
  )
}

export default Contact
