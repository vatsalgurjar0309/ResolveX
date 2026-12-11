'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

gsap.registerPlugin(ScrollTrigger)

interface HomeMotionContextValue {
  reducedMotion: boolean
  scrollTo: (target: string | number) => void
}

const HomeMotionContext = createContext<HomeMotionContextValue>({
  reducedMotion: false,
  scrollTo: () => {},
})

export function useHomeMotion() {
  return useContext(HomeMotionContext)
}

export function HomeMotionProvider({ children }: { children: React.ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null)
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncMotionPref = () => setReducedMotion(mq.matches)
    syncMotionPref()
    mq.addEventListener('change', syncMotionPref)

    if (mq.matches) {
      return () => mq.removeEventListener('change', syncMotionPref)
    }

    const lenis = new Lenis({
      duration: 1.12,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.1,
    })
    lenisRef.current = lenis

    const onLenisScroll = () => {
      ScrollTrigger.update()
    }
    lenis.on('scroll', onLenisScroll)

    const onTick = (time: number) => {
      lenis.raf(time * 1000)
    }
    gsap.ticker.add(onTick)
    gsap.ticker.lagSmoothing(0)

    const refreshId = requestAnimationFrame(() => {
      ScrollTrigger.refresh()
    })

    const onResize = () => ScrollTrigger.refresh()
    window.addEventListener('resize', onResize, { passive: true })
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => ScrollTrigger.refresh())
    }

    return () => {
      cancelAnimationFrame(refreshId)
      window.removeEventListener('resize', onResize)
      mq.removeEventListener('change', syncMotionPref)
      gsap.ticker.remove(onTick)
      lenis.off('scroll', onLenisScroll)
      lenis.destroy()
      lenisRef.current = null
      ScrollTrigger.getAll().forEach((st) => st.kill())
    }
  }, [])

  const scrollTo = useCallback(
    (target: string | number) => {
      if (reducedMotion || !lenisRef.current) {
        if (typeof target === 'number') {
          window.scrollTo({ top: target, behavior: reducedMotion ? 'auto' : 'smooth' })
        } else {
          const el = document.querySelector(target)
          el?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
        }
        return
      }
      lenisRef.current.scrollTo(target, { offset: -72, duration: 1.05 })
    },
    [reducedMotion],
  )

  return (
    <HomeMotionContext.Provider value={{ reducedMotion, scrollTo }}>
      {children}
    </HomeMotionContext.Provider>
  )
}
