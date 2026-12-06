import { useEffect, useRef, useState } from 'react'
import { Button } from '@heroui/react'
import { cn } from 'cn'

const SCREEN_BUTTON = 'absolute left-1/2 -translate-x-1/2 cursor-pointer rounded-full bg-black/70 font-medium whitespace-nowrap text-white ring-1 ring-white/25'

// A video on a phone's screen. It loops while `playing`, and always starts out
// silent, because browsers only autoplay silent video. With reduced motion, it
// waits for the play button instead.
//
// `vertical` videos (9:16) are shown whole, with black above and below, so no
// captions get cut off. Others are screen recordings that fill the screen.
// `sound` adds a button to turn the audio on and off. The choice (`soundOn`)
// belongs to the row, so it carries over to the next video. Only the playing one
// is heard.
function ProjectVideo({ title, src, poster, playing, load, vertical, sound, soundOn, onSoundChange, onToggleSound }) {
  const video = useRef(null)
  const [reducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [asked, setAsked] = useState(false) // the play button was pressed
  const run = playing && (!reducedMotion || asked)
  const wantsSound = Boolean(sound && soundOn)

  useEffect(() => {
    const element = video.current
    if (!run) return element.pause()
    element.muted = !wantsSound
    element.play().catch((error) => {
      // If it was the sound that got refused, carry on silently and switch the
      // toggle off to match. Otherwise (a power saving mode, say) the cover
      // image stays up.
      if (error.name !== 'NotAllowedError' || element.muted) return
      element.muted = true
      onSoundChange(false)
      element.play().catch(() => {})
    })
  }, [run, wantsSound, onSoundChange])

  return (
    // For screen recordings, the black strip stands in for the status bar, so
    // the Dynamic Island doesn't cover the top of the recording.
    <div className={cn('relative flex size-full flex-col bg-black', !vertical && 'pt-[11.7cqw]')}>
      <video
        ref={video}
        src={src}
        poster={poster}
        // Videos with sound are long, so they wait until their row is near.
        preload={sound && !load ? 'metadata' : 'auto'}
        // Only the starting state. The effect above sets it from then on.
        muted
        loop
        playsInline
        aria-label={title}
        className={cn('min-h-0 w-full flex-1', vertical ? 'object-contain' : 'object-cover object-top')}
      />
      {sound && run && (
        // Centered between the bottom of a 9:16 video and the bottom edge of
        // the phone. In shares of the phone's width, that's 18 of black below
        // the video plus 3.7 of frame below the screen.
        <div className="absolute inset-x-0 bottom-[8.5cqw] md:bottom-[7.15cqw] flex h-0 items-center justify-center">
          <Button
            isIconOnly
            variant="primary"
            aria-label={soundOn ? 'Mute' : 'Turn sound on'}
            onPress={onToggleSound}
            className="size-[max(16px,10cqw)] md:size-[max(20px,13cqw)] min-h-0 min-w-0 shrink-0 p-0 rounded-full after:absolute after:-inset-2 after:content-['']"
          >
            {/* The icon font sets its own size, so ours has to be inline. */}
            <span aria-hidden="true" className="material-symbols-outlined text-white [--icon:max(11px,6cqw)] md:[--icon:max(13px,7.5cqw)]" style={{ fontSize: 'var(--icon)' }}>
              {soundOn ? 'volume_up' : 'volume_off'}
            </span>
          </Button>
        </div>
      )}
      {reducedMotion && playing && !asked && (
        <button type="button" onClick={() => setAsked(true)} className={cn(SCREEN_BUTTON, 'top-1/2 -translate-y-1/2 px-[6cqw] py-[3cqw] text-[5cqw]')}>
          Play video
        </button>
      )}
    </div>
  )
}

export default ProjectVideo
