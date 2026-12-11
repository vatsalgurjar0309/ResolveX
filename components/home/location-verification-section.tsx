'use client'

import { useEffect, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowRight, Check, MapPin } from 'lucide-react'
import { useHomeMotion } from '@/components/home/motion-provider'

gsap.registerPlugin(ScrollTrigger)

export function LocationVerificationSection() {
  const { reducedMotion } = useHomeMotion()
  const sectionRef = useRef<HTMLElement>(null)
  const photoRef = useRef<HTMLDivElement>(null)
  const pinRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLSpanElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const checkRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const section = sectionRef.current
    if (!section || reducedMotion) return

    const ctx = gsap.context(() => {
      gsap.fromTo(
        photoRef.current,
        { scale: 1.12 },
        {
          scale: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        },
      )

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 62%',
          once: true,
        },
      })

      tl.fromTo(
        pinRef.current,
        { y: -24, scale: 0.6, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.65, ease: 'back.out(1.8)' },
      )
        .fromTo(
          ringRef.current,
          { scale: 0.4, opacity: 0.9 },
          { scale: 2.3, opacity: 0, duration: 1.2, ease: 'power2.out' },
          '-=0.35',
        )
        .fromTo(
          cardRef.current,
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.55, ease: 'power3.out' },
          '-=0.85',
        )
        .fromTo(
          checkRef.current,
          { scale: 0, opacity: 0 },
          { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(2)' },
          '-=0.25',
        )
    }, section)

    return () => ctx.revert()
  }, [reducedMotion])

  return (
    <section
      ref={sectionRef}
      aria-labelledby="location-heading"
      className="relative flex min-h-[78dvh] w-full items-center overflow-hidden bg-[#0A100D] py-24 sm:py-32"
    >
      {/* Wide Elevated Campus Photo */}
      <div ref={photoRef} className="pointer-events-none absolute inset-0 will-change-transform">
        <Image
          src="/images/home/campus-aerial.jpg"
          alt="Aerial golden-hour view of Acropolis Institute campus buildings and grounds"
          fill
          sizes="100vw"
          className="object-cover object-center opacity-70"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(90deg,#0A100D_0%,rgba(10,16,13,0.92)_35%,rgba(10,16,13,0.5)_68%,rgba(10,16,13,0.75)_100%)]"
        />
        <div aria-hidden className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#111714] to-transparent" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#111714] to-transparent" />
      </div>

      {/* Concentric Pin Visual on Right Side of Campus Aerial */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-[18%] hidden -translate-y-1/2 items-center justify-center lg:flex"
      >
        <span className="size-44 rounded-full border border-[#D5F64A]/20 bg-[#D5F64A]/[0.04]" />
        <span
          ref={ringRef}
          className="absolute size-16 rounded-full border-2 border-[#D5F64A]/80"
        />
        <div
          ref={pinRef}
          className="absolute flex size-12 items-center justify-center rounded-full border border-[#D5F64A] bg-[#111714]/90 text-[#D5F64A] shadow-[0_0_28px_rgba(213,246,74,0.45)]"
        >
          <MapPin className="size-5" />
        </div>
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[1380px] px-5 sm:px-8 lg:px-12">
        <div className="max-w-xl">
          <h2
            id="location-heading"
            className="font-extrabold tracking-[-0.045em] text-[#F5F5ED]"
            style={{ fontSize: 'clamp(2.75rem, 6.8vw, 5.75rem)', lineHeight: 0.96 }}
          >
            Right here.
            <span className="block text-[#D5F64A]">On campus.</span>
          </h2>

          <p className="mt-5 max-w-md text-sm leading-relaxed text-[#A3ACA5] sm:text-base">
            Reports are verified on campus grounds before dispatch, keeping every queue focused on real campus incidents.
          </p>

          {/* Compact Location Verification Card */}
          <div
            ref={cardRef}
            className="mt-8 inline-flex w-full max-w-sm flex-col gap-3 rounded-2xl border border-[#303C32] bg-[#19211C]/90 p-4 shadow-[0_22px_50px_-20px_rgba(0,0,0,0.85)] backdrop-blur-md"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex size-8 items-center justify-center rounded-lg bg-[#D5F64A]/15 text-[#D5F64A]">
                  <MapPin className="size-4" aria-hidden />
                </span>
                <div>
                  <p className="text-[11px] font-medium tracking-wider text-[#A3ACA5] uppercase">
                    Campus Location
                  </p>
                  <p className="text-sm font-bold text-[#F5F5ED]">Acropolis Institute of Technology</p>
                </div>
              </div>
              <span
                ref={checkRef}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#65D98B]/15 px-2.5 py-1 text-[11px] font-bold text-[#65D98B]"
              >
                <Check className="size-3" strokeWidth={3} aria-hidden />
                Campus verified
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-[#303C32]/70 pt-2.5 text-[11px] text-[#A3ACA5]">
              <span>Preview only · GPS checked at submission</span>
              <Link
                href="/student?new=1"
                className="inline-flex items-center gap-1 font-semibold text-[#D5F64A] hover:underline"
              >
                Verify &amp; report
                <ArrowRight className="size-3" aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
