import { useEffect, useRef } from 'react'
import { ScrollArea } from '@/components/ui/scroll-area'
import WorkSurface from '@/components/work/WorkSurface'
import Footer from './sections/Footer'
import Hero from './sections/Hero'
import OurWork from './sections/OurWork'

function App() {
  const viewportRef = useRef(null)

  // The page scrolls inside the viewport, so focus it to make arrow keys,
  // Space and Page Down work without a click first.
  useEffect(() => {
    viewportRef.current.focus({ preventScroll: true })
  }, [])

  return (
    <ScrollArea viewportRef={viewportRef} className="h-dvh">
      <main>
        <Hero />
        <WorkSurface>
          <OurWork />
        </WorkSurface>
        <Footer />
      </main>
    </ScrollArea>
  )
}

export default App
