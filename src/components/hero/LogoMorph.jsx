// Adapted from "Text Morph" by Originkit: morphs between images, not words.
import { useEffect, useId, useRef, useState } from 'react'
import { createLogoMorph } from '@/components/hero/createLogoMorph'
import LogoIntro from '@/components/hero/LogoIntro'
import logoTextBlack from '@/assets/logo-text-black.png'
import logoTextWhite from '@/assets/logo-text-white.png'
import logoBlack from '@/assets/logo-black.png'
import logoWhite from '@/assets/logo-white.png'
import { useDarkMode } from '@/hooks/useDarkMode'
import { useInView } from '@/hooks/useInView'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { usePageVisible } from '@/hooks/usePageVisible'

// Shown in this order. The first one is visible on load.
// The intro lands on the first one, so it has to stay the "C".
// `top-*` is where each image's middle sits. The wordmark is much shorter than
// the "C", so it sits lower, to stay close to the tagline below. Its bottom edge
// is at 12.25rem, and 0.0667 is half its height as a share of its width.
const frames = [
  { light: logoBlack, dark: logoWhite, width: 456, height: 435, className: 'top-1/2 w-36 md:w-44' },
  { light: logoTextBlack, dark: logoTextWhite, width: 855, height: 114, className: 'top-[calc(12.25rem-min(80vw,32rem)*0.0667)] w-[min(80vw,32rem)]' },
]

const MORPH = 1.8 // seconds to turn one image into the next
const HOLD = 1 // seconds each image stays fully visible
const SLOT = MORPH + HOLD
const CYCLE = SLOT * frames.length

// Where each image sits inside the box, in CSS px. Mirrors the `className`s above.
function layout(width, height) {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  const wide = window.matchMedia('(min-width: 48rem)').matches
  const mark = (wide ? 11 : 9) * rem
  const word = Math.min(0.8 * window.innerWidth, 32 * rem)
  return [
    { cx: width / 2, cy: height / 2, w: mark },
    { cx: width / 2, cy: 12.25 * rem - word * 0.0667, w: word },
  ]
}

const percent = (seconds) => `${((seconds / CYCLE) * 100).toFixed(4)}%`

function LogoMorph() {
  const ref = useRef(null)
  const theme = useDarkMode() ? 'dark' : 'light'
  const inView = useInView(ref)
  const pageVisible = usePageVisible()
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const firstImageRef = useRef(null)
  const morphRef = useRef(null)
  // Set once the canvas has drawn, which is when the CSS version steps aside.
  const [canvasReady, setCanvasReady] = useState(false)
  const [introDone, setIntroDone] = useState(false)
  const showIntro = !introDone && !reducedMotion
  // Waits for the intro, and stops the repainting while nobody can see it.
  const animationPlayState = !showIntro && inView && pageVisible ? 'running' : 'paused'

  // The canvas draws the same animation as the CSS below, but identically on
  // every device. The CSS version stays as the fallback when WebGL is missing.
  const running = animationPlayState === 'running'
  useEffect(() => {
    const morph = createLogoMorph({
      container: ref.current,
      frames,
      layout,
      timing: { morph: MORPH, hold: HOLD },
      onReady: () => setCanvasReady(true),
      onLost: () => setCanvasReady(false),
    })
    morphRef.current = morph
    return () => {
      morph?.destroy()
      morphRef.current = null
    }
  }, [])
  useEffect(() => {
    morphRef.current?.setTheme(theme)
  }, [theme, canvasReady])
  useEffect(() => {
    morphRef.current?.setActive(running && !reducedMotion)
  }, [running, reducedMotion])

  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const filterId = `morph-filter-${id}`
  const animation = `morph-${id}`

  const hidden = 'translate(-50%, -50%) scale'
  // The filter hardens edges, so it is switched off while an image holds still.
  const keyframes = `
@keyframes ${animation}-filter {
  0%, 100% { filter: none; }
  ${(HOLD / SLOT) * 100}% { filter: url(#${filterId}); }
}
@keyframes ${animation} {
  0% { opacity: 0; filter: blur(20px); transform: ${hidden}(0.8); }
  ${percent(MORPH)}, ${percent(MORPH + HOLD)} { opacity: 1; filter: blur(0); transform: ${hidden}(1); }
  ${percent(2 * MORPH + HOLD)}, 100% { opacity: 0; filter: blur(20px); transform: ${hidden}(1.2); }
}
`

  return (
    <div ref={ref} aria-hidden="true" className="relative h-60 w-full select-none">
      <style>{keyframes}</style>

      <svg className="pointer-events-none absolute size-0">
        <defs>
          {/* Sharpens the overlapping blurs so the shapes melt together. */}
          <filter id={filterId}>
            <feColorMatrix
              in="SourceGraphic"
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 25 -9"
              result="goo"
            />
            <feComposite
              in="SourceGraphic"
              in2="goo"
              operator="atop"
              result="merged"
            />
            {/* Smooths the stair-steps the threshold leaves behind. */}
            <feGaussianBlur in="merged" stdDeviation="0.6" />
          </filter>
        </defs>
      </svg>

      <div
        className="absolute inset-0"
        style={{
          animation: reducedMotion || canvasReady
            ? 'none'
            : `${animation}-filter ${SLOT}s infinite step-end`,
          animationPlayState,
        }}
      >
        {frames.map((frame, i) => (
          <img
            // Stable key: a theme switch must not restart one animation.
            key={i}
            ref={i === 0 ? firstImageRef : undefined}
            src={frame[theme]}
            width={frame.width}
            height={frame.height}
            alt=""
            draggable="false"
            className={`absolute left-1/2 h-auto max-w-none ${frame.className}`}
            style={{
              transform: 'translate(-50%, -50%)',
              opacity: i === 0 && !canvasReady ? 1 : 0,
              // The negative offset starts the first image fully visible
              // instead of fading it in from nothing.
              animation: reducedMotion || canvasReady
                ? 'none'
                : `${animation} ${CYCLE}s ${SLOT * i - MORPH}s infinite ease-in-out`,
              animationPlayState,
            }}
          />
        ))}
      </div>

      {/* Must stay after the images: React sets their ref in tree order, and
          the intro reads it as soon as it mounts. */}
      {showIntro && (
        <LogoIntro targetRef={firstImageRef} onDone={() => setIntroDone(true)} />
      )}
    </div>
  )
}

export default LogoMorph
