import logoBlack from '@/assets/logo-black.png'
import logoWhite from '@/assets/logo-white.png'
import HeroVisualSlot from '../components/hero/HeroVisualSlot'
import Section from '../components/Section'
import SocialBadges from '../components/SocialBadges'
import Contact from './Contact'

const year = new Date().getFullYear()

function Footer() {
  return (
    <footer>
      <Section aria-label="Footer" className="justify-end! pt-24! pb-8! bg-beige text-slate-900 dark:bg-black dark:text-off-white">
        <HeroVisualSlot />
        {/* Flipped, so the shadow starts at the top edge. */}
        <div aria-hidden="true" className="edge-fade edge-fade-soft pointer-events-none absolute inset-x-0 h-[min(14rem,31svh)] top-0 rotate-180" />
        {/* The bottom one reaches higher, behind the text. */}
        <div aria-hidden="true" className="edge-fade edge-fade-soft pointer-events-none absolute inset-x-0 bottom-0 h-[min(18rem,40svh)]" />
        <div className="relative z-10 flex w-full flex-col items-center text-center">
          <Contact />
          <div className="h-36 sm:h-44" />
          <p className="flex items-center gap-2 text-lg font-semibold">
            <img src={logoBlack} alt="" width="456" height="435" className="h-5 w-auto dark:hidden" />
            <img src={logoWhite} alt="" width="456" height="435" className="hidden h-5 w-auto dark:block" />
            cognitiv
          </p>
          <p className="mt-3 text-base font-semibold">Got an idea? Let&rsquo;s build it.</p>
          <div className="mt-4">
            <SocialBadges />
          </div>
          <p className="mt-4 text-sm font-semibold">
            &copy; {year} cognitiv
          </p>
        </div>
      </Section>
    </footer>
  )
}

export default Footer
