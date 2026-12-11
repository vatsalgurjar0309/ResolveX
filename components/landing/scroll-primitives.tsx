'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

export function TopScrollProgress() {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    let raf = 0
    const update = () => {
      const doc = document.documentElement
      const max = doc.scrollHeight - window.innerHeight
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      setProgress(ratio)
      raf = 0
    }
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (raf) window.cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div aria-hidden className="pointer-events-none fixed top-0 right-0 left-0 z-50 h-[2px] bg-transparent">
      <div
        className="h-full bg-copper transition-[width] duration-75 ease-out"
        style={{ width: `${progress * 100}%` }}
      />
    </div>
  )
}

export function RevealBlock({
  children,
  delayMs = 0,
  className,
}: {
  children: React.ReactNode
  delayMs?: number
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true)
            observer.unobserve(entry.target)
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -36px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={cn(
        'transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transform-none motion-reduce:opacity-100',
        visible ? 'translate-y-0 opacity-100' : 'translate-y-7 opacity-0',
        className,
      )}
    >
      {children}
    </div>
  )
}

export function TiltSurface({
  children,
  intensity = 5,
  className,
}: {
  children: React.ReactNode
  intensity?: number
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [rot, setRot] = useState({ rx: 0, ry: 0, hovered: false })

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width - 0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5
    setRot({
      rx: -ny * intensity,
      ry: nx * intensity,
      hovered: true,
    })
  }

  function onLeave() {
    setRot({ rx: 0, ry: 0, hovered: false })
  }

  return (
    <div style={{ perspective: '1200px' }} className={cn('relative', className)}>
      <div
        ref={ref}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        style={{
          transformStyle: 'preserve-3d',
          transform: `rotateX(${rot.rx}deg) rotateY(${rot.ry}deg) translateY(${rot.hovered ? -3 : 0}px)`,
        }}
        className="transition-transform duration-300 ease-out will-change-transform motion-reduce:transform-none"
      >
        {children}
      </div>
    </div>
  )
}

export function LayeredCardStack({
  children,
  backLayerClassName,
  midLayerClassName,
  className,
}: {
  children: React.ReactNode
  backLayerClassName?: string
  midLayerClassName?: string
  className?: string
}) {
  return (
    <div className={cn('relative', className)}>
      {/* Bottom physical sheet */}
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-0 translate-x-3 translate-y-3 rounded-3xl border border-border/70 bg-surface shadow-[0_12px_28px_-12px_rgba(19,38,56,0.12)]',
          backLayerClassName,
        )}
      />
      {/* Middle physical sheet */}
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-3xl border border-border/75 bg-[#fbf8f2] shadow-[0_8px_22px_-10px_rgba(19,38,56,0.1)]',
          midLayerClassName,
        )}
      />
      {/* Foreground centerpiece card */}
      <div className="relative">{children}</div>
    </div>
  )
}
