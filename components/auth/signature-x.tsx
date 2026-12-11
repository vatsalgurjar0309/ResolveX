'use client'

import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { cn } from '@/lib/utils'

interface SignatureXProps {
  mode: 'login' | 'register'
  className?: string
}

export function SignatureX({ mode, className }: SignatureXProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const sculptureRef = useRef<HTMLDivElement>(null)
  const sweepRef = useRef<HTMLDivElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)
  const desktopPathRef = useRef<SVGPathElement>(null)
  const desktopDotRef = useRef<SVGCircleElement>(null)
  const mobilePathRef = useRef<SVGPathElement>(null)
  const [reducedMotion, setReducedMotion] = useState(false)

  // Detect prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Initial GSAP entrance: X fade/scale (0.96 -> 1), light sweep, glow, and SVG line draw
  useEffect(() => {
    if (reducedMotion) return

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })

      if (sculptureRef.current) {
        tl.fromTo(
          sculptureRef.current,
          { opacity: 0, scale: 0.96 },
          { opacity: 1, scale: 1, duration: 0.75 },
          0,
        )
      }

      if (glowRef.current) {
        tl.fromTo(
          glowRef.current,
          { opacity: 0, scale: 0.9 },
          { opacity: 1, scale: 1, duration: 0.85 },
          0.1,
        )
      }

      if (sweepRef.current) {
        tl.fromTo(
          sweepRef.current,
          { xPercent: -120, opacity: 0 },
          { xPercent: 140, opacity: 0.45, duration: 0.9, ease: 'power2.inOut' },
          0.2,
        ).to(sweepRef.current, { opacity: 0, duration: 0.25 }, 0.95)
      }
    }, containerRef)

    return () => ctx.revert()
  }, [reducedMotion])

  // Draw / redraw curved electric-lime connecting line on mount & mode transition
  useEffect(() => {
    const desktopPath = desktopPathRef.current
    const mobilePath = mobilePathRef.current
    const dot = desktopDotRef.current

    if (reducedMotion) {
      if (desktopPath) {
        desktopPath.style.strokeDasharray = 'none'
        desktopPath.style.strokeDashoffset = '0'
      }
      if (mobilePath) {
        mobilePath.style.strokeDasharray = 'none'
        mobilePath.style.strokeDashoffset = '0'
      }
      return
    }

    const ctx = gsap.context(() => {
      if (desktopPath) {
        const len = desktopPath.getTotalLength()
        gsap.set(desktopPath, { strokeDasharray: len, strokeDashoffset: len, opacity: 0.9 })
        gsap.to(desktopPath, {
          strokeDashoffset: 0,
          duration: 0.8,
          delay: 0.15,
          ease: 'power2.out',
        })

        if (dot) {
          const proxy = { t: 0 }
          gsap.set(dot, { opacity: 0 })
          gsap.to(proxy, {
            t: 1,
            duration: 0.85,
            delay: 0.15,
            ease: 'power2.out',
            onStart: () => {
              gsap.set(dot, { opacity: 0.95 })
            },
            onUpdate: () => {
              const pt = desktopPath.getPointAtLength(proxy.t * len)
              dot.setAttribute('cx', pt.x.toFixed(1))
              dot.setAttribute('cy', pt.y.toFixed(1))
            },
            onComplete: () => {
              gsap.to(dot, { opacity: 0, duration: 0.35 })
            },
          })
        }
      }

      if (mobilePath) {
        const mLen = mobilePath.getTotalLength()
        gsap.set(mobilePath, { strokeDasharray: mLen, strokeDashoffset: mLen })
        gsap.to(mobilePath, {
          strokeDashoffset: 0,
          duration: 0.7,
          delay: 0.15,
          ease: 'power2.out',
        })
      }
    }, containerRef)

    return () => ctx.revert()
  }, [mode, reducedMotion])

  // Smooth desktop mouse parallax (±3.5 deg) with resting return on mouse leave
  useEffect(() => {
    const container = containerRef.current
    const sculpture = sculptureRef.current
    if (!container || !sculpture || reducedMotion) return

    let targetX = 0
    let targetY = 0
    let currentX = 0
    let currentY = 0
    let rafId: number | null = null

    const animate = () => {
      currentX += (targetX - currentX) * 0.1
      currentY += (targetY - currentY) * 0.1
      sculpture.style.transform = `perspective(1000px) rotateX(${currentX.toFixed(2)}deg) rotateY(${currentY.toFixed(2)}deg)`
      if (Math.abs(targetX - currentX) > 0.02 || Math.abs(targetY - currentY) > 0.02) {
        rafId = requestAnimationFrame(animate)
      } else {
        rafId = null
      }
    }

    const handleMove = (e: MouseEvent) => {
      if (window.innerWidth < 1024) return
      const rect = container.getBoundingClientRect()
      const nx = (e.clientX - rect.left) / rect.width - 0.5
      const ny = (e.clientY - rect.top) / rect.height - 0.5
      targetY = nx * 7 // ±3.5 deg
      targetX = -ny * 7
      if (!rafId) rafId = requestAnimationFrame(animate)
    }

    const handleLeave = () => {
      targetX = 0
      targetY = 0
      if (!rafId) rafId = requestAnimationFrame(animate)
    }

    container.addEventListener('mousemove', handleMove)
    container.addEventListener('mouseleave', handleLeave)
    return () => {
      container.removeEventListener('mousemove', handleMove)
      container.removeEventListener('mouseleave', handleLeave)
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [reducedMotion])

  return (
    <div
      ref={containerRef}
      aria-hidden
      className={cn(
        'relative flex w-full items-center justify-center select-none',
        className,
      )}
    >
      {/* Subtle architectural grid behind sculpture */}
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(213, 246, 74, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(213, 246, 74, 0.045) 1px, transparent 1px)',
          backgroundSize: '46px 46px',
          maskImage: 'radial-gradient(ellipse 68% 68% at 50% 50%, black 20%, transparent 80%)',
          WebkitMaskImage: 'radial-gradient(ellipse 68% 68% at 50% 50%, black 20%, transparent 80%)',
        }}
      />

      {/* Soft environmental lime lighting & floor bounce */}
      <div
        ref={glowRef}
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 size-[280px] sm:size-[360px] lg:size-[480px] rounded-full"
        style={{
          background:
            'radial-gradient(circle at 50% 62%, rgba(213, 246, 74, 0.14) 0%, rgba(213, 246, 74, 0.04) 42%, transparent 72%)',
        }}
      />

      {/* Sculptural Metallic X with smooth mode crossfade + 3D parallax */}
      <div
        ref={sculptureRef}
        className="relative z-10 aspect-square w-[190px] sm:w-[260px] lg:w-[400px] xl:w-[450px] transition-transform duration-300 ease-out will-change-transform"
      >
        <div
          className="relative size-full overflow-hidden"
          style={{
            maskImage: 'radial-gradient(circle at 50% 48%, black 32%, transparent 70%)',
            WebkitMaskImage: 'radial-gradient(circle at 50% 48%, black 32%, transparent 70%)',
          }}
        >
          {/* Sign-in orientation */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/auth-x-signin.jpg"
            alt=""
            className={cn(
              'absolute inset-0 size-full object-contain transition-all duration-500 ease-out',
              mode === 'login' ? 'scale-100 opacity-100 rotate-0' : 'scale-95 opacity-0 -rotate-6',
            )}
          />
          {/* Create-account orientation */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/auth-x-register.jpg"
            alt=""
            className={cn(
              'absolute inset-0 size-full object-contain transition-all duration-500 ease-out',
              mode === 'register' ? 'scale-100 opacity-100 rotate-0' : 'scale-95 opacity-0 rotate-6',
            )}
          />

          {/* Subtle diagonal metallic light sweep */}
          <div
            ref={sweepRef}
            className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 opacity-0"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(245, 245, 237, 0.22) 50%, transparent 100%)',
            }}
          />
        </div>
      </div>

      {/* Desktop curved electric-lime connecting line extending toward form */}
      <svg
        viewBox="0 0 420 120"
        fill="none"
        className="pointer-events-none absolute left-[60%] top-[53%] z-0 hidden w-[44%] max-w-[360px] -translate-y-1/2 overflow-visible lg:block"
      >
        <defs>
          <linearGradient id="auth-lime-line" x1="0%" y1="50%" x2="100%" y2="20%">
            <stop offset="0%" stopColor="#D5F64A" stopOpacity="0.9" />
            <stop offset="70%" stopColor="#D5F64A" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#D5F64A" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          ref={desktopPathRef}
          d={
            mode === 'login'
              ? 'M 0 58 C 110 82, 240 24, 395 16'
              : 'M 0 64 C 125 36, 250 86, 395 42'
          }
          stroke="url(#auth-lime-line)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle
          ref={desktopDotRef}
          r="3"
          fill="#D5F64A"
          opacity="0"
          style={{ filter: 'drop-shadow(0 0 6px rgba(213, 246, 74, 0.85))' }}
        />
      </svg>

      {/* Mobile / tablet compact connecting line */}
      <svg
        viewBox="0 0 240 32"
        fill="none"
        className="pointer-events-none absolute -bottom-3 left-1/2 z-0 h-6 w-48 -translate-x-1/2 lg:hidden"
      >
        <path
          ref={mobilePathRef}
          d="M 10 8 Q 120 28 230 8"
          stroke="#D5F64A"
          strokeOpacity="0.5"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
      </svg>
    </div>
  )
}
