'use client'

import { useEffect, useState } from 'react'
import { LayeredCardStack, RevealBlock, TiltSurface } from '@/components/landing/scroll-primitives'

export { LayeredCardStack, RevealBlock, TiltSurface }

export function CountUpNumber({
  value,
  suffix = '',
  durationMs = 550,
}: {
  value: number
  suffix?: string
  durationMs?: number
}) {
  const [display, setDisplay] = useState(value)

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) {
      setDisplay(value)
      return
    }

    const startVal = 0
    const startTime = performance.now()
    let raf = 0

    const tick = (now: number) => {
      const elapsed = now - startTime
      const t = Math.min(1, elapsed / durationMs)
      const eased = 1 - Math.pow(1 - t, 3)
      setDisplay(Math.round(startVal + (value - startVal) * eased))
      if (t < 1) {
        raf = window.requestAnimationFrame(tick)
      }
    }

    raf = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(raf)
  }, [value, durationMs])

  return (
    <span className="tabular-nums">
      {display}
      {suffix}
    </span>
  )
}
