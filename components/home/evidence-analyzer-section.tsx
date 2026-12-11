'use client'

import { useEffect, useRef } from 'react'
import Image from 'next/image'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { CheckCircle2, Sparkles, Zap } from 'lucide-react'
import { useHomeMotion } from '@/components/home/motion-provider'

gsap.registerPlugin(ScrollTrigger)

export function EvidenceAnalyzerSection() {
  const { reducedMotion } = useHomeMotion()
  const sectionRef = useRef<HTMLElement>(null)
  const photoMaskRef = useRef<HTMLDivElement>(null)
  const scanLineRef = useRef<HTMLDivElement>(null)
  const bracketsRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const item1Ref = useRef<HTMLDivElement>(null)
  const item2Ref = useRef<HTMLDivElement>(null)
  const item3Ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const section = sectionRef.current
    if (!section || reducedMotion) return

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 66%',
          once: true,
        },
      })

      tl.fromTo(
        photoMaskRef.current,
        { clipPath: 'inset(10% 0% 10% 0%)', opacity: 0.4 },
        { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, duration: 0.8, ease: 'power3.out' },
      )
        .fromTo(
          bracketsRef.current,
          { scale: 1.08, opacity: 0 },
          { scale: 1, opacity: 1, duration: 0.5, ease: 'power2.out' },
          '-=0.45',
        )
        .fromTo(
          scanLineRef.current,
          { top: '12%', opacity: 0 },
          { top: '86%', opacity: 1, duration: 1.1, ease: 'power1.inOut' },
          '-=0.35',
        )
        .to(scanLineRef.current, { opacity: 0, duration: 0.3 })
        .fromTo(
          panelRef.current,
          { x: 26, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.6, ease: 'power3.out' },
          '-=1.0',
        )
        .fromTo(
          [item1Ref.current, item2Ref.current, item3Ref.current],
          { y: 12, opacity: 0 },
          { y: 0, opacity: 1, stagger: 0.14, duration: 0.45, ease: 'power2.out' },
          '-=0.45',
        )
        .to(
          panelRef.current,
          { borderColor: '#D5F64A', boxShadow: '0 0 36px -14px rgba(213, 246, 74, 0.3)', duration: 0.4 },
          '-=0.15',
        )
    }, section)

    return () => ctx.revert()
  }, [reducedMotion])

  return (
    <section
      id="ai-capabilities"
      ref={sectionRef}
      aria-labelledby="evidence-heading"
      className="relative overflow-hidden bg-[#111714] py-24 sm:py-32"
    >
      <div className="mx-auto grid w-full max-w-[1380px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:gap-14 lg:px-12">
        {/* Left: Damaged Switchboard Photograph with Scanning Brackets */}
        <div className="relative lg:col-span-6">
          <div
            ref={photoMaskRef}
            className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl border border-[#303C32] bg-[#0A100D]"
          >
            <Image
              src="/images/home/switchboard-damage.jpg"
              alt="Close-up photograph of a cracked electrical switchboard plate in a campus corridor"
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
            <div
              aria-hidden
              className="absolute inset-0 bg-gradient-to-tr from-[#0A100D]/70 via-transparent to-[#0A100D]/25"
            />

            {/* 4 Lime Scanning Corner Brackets */}
            <div ref={bracketsRef} aria-hidden className="pointer-events-none absolute inset-6 sm:inset-8">
              <span className="absolute top-0 left-0 h-8 w-8 rounded-tl-xl border-t-2 border-l-2 border-[#D5F64A]" />
              <span className="absolute top-0 right-0 h-8 w-8 rounded-tr-xl border-t-2 border-r-2 border-[#D5F64A]" />
              <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-xl border-b-2 border-l-2 border-[#D5F64A]" />
              <span className="absolute right-0 bottom-0 h-8 w-8 rounded-br-xl border-r-2 border-b-2 border-[#D5F64A]" />
            </div>

            {/* Scanning Line */}
            <div
              ref={scanLineRef}
              aria-hidden
              className="pointer-events-none absolute inset-x-8 h-[2px] bg-gradient-to-r from-transparent via-[#D5F64A] to-transparent opacity-0 shadow-[0_0_16px_rgba(213,246,74,0.8)]"
            />
          </div>
        </div>

        {/* Right: Heading + Floating AI Evidence Review Panel */}
        <div className="flex flex-col gap-7 lg:col-span-6">
          <div>
            <h2
              id="evidence-heading"
              className="font-extrabold tracking-[-0.045em] text-[#F5F5ED]"
              style={{ fontSize: 'clamp(2.65rem, 6vw, 5.25rem)', lineHeight: 0.96 }}
            >
              Proof in
              <span className="block">the picture.</span>
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#A3ACA5] sm:text-base">
              Uploaded photos are checked against the written complaint to highlight visible evidence and flag unclear attachments for staff.
            </p>
          </div>

          <div
            ref={panelRef}
            className="w-full max-w-md rounded-2xl border border-[#303C32] bg-[#19211C] p-5 shadow-[0_26px_60px_-24px_rgba(0,0,0,0.85)]"
          >
            <div className="flex items-center justify-between border-b border-[#303C32] pb-3.5">
              <span className="inline-flex items-center gap-2 text-xs font-bold tracking-wider text-[#F5F5ED] uppercase">
                <Sparkles className="size-3.5 text-[#D5F64A]" aria-hidden />
                AI Evidence Review
              </span>
              <span className="rounded-full border border-[#303C32] bg-[#111714] px-2.5 py-0.5 text-[10px] font-semibold text-[#A3ACA5]">
                Demo Preview
              </span>
            </div>

            <div className="mt-4 flex items-center gap-3.5">
              <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-[#303C32]">
                <Image
                  src="/images/home/switchboard-damage.jpg"
                  alt="Evidence thumbnail of damaged switchboard"
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              </div>

              <div ref={item1Ref} className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#65D98B]">
                  <CheckCircle2 className="size-3.5" aria-hidden />
                  Supports the report
                </span>
                <p className="mt-1 truncate text-sm font-bold text-[#F5F5ED]">
                  Damaged electrical switchboard
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-[#F2BA49]">
                  <Zap className="size-3" aria-hidden />
                  High priority · Electrical
                </p>
              </div>
            </div>

            <div ref={item2Ref} className="mt-4 rounded-xl border border-[#303C32]/80 bg-[#111714] p-3 text-xs leading-relaxed text-[#A3ACA5]">
              <span className="font-semibold text-[#F5F5ED]">Visible observation:</span> Cracked faceplate and exposed internal wiring visible on corridor wall. No obvious signs of alteration.
            </div>

            <p ref={item3Ref} className="mt-3 text-[11px] text-[#A3ACA5]">
              Illustrative sample. Gemini photo evidence analysis assists with relevance review during authenticated reporting and never blocks emergencies.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
