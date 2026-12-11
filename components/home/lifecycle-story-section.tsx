'use client'

import { useEffect, useRef } from 'react'
import Image from 'next/image'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { AlertCircle, Check, GitBranch, MapPin } from 'lucide-react'
import { useHomeMotion } from '@/components/home/motion-provider'

gsap.registerPlugin(ScrollTrigger)

function setupCardBorderSvg(cardEl: HTMLElement | null, svgEl: SVGSVGElement | null, rectEl: SVGRectElement | null): number {
  if (!cardEl || !svgEl || !rectEl) return 900
  const w = Math.max(200, Math.round(cardEl.offsetWidth))
  const h = Math.max(88, Math.round(cardEl.offsetHeight))
  svgEl.setAttribute('viewBox', `0 0 ${w} ${h}`)
  rectEl.setAttribute('x', '1')
  rectEl.setAttribute('y', '1')
  rectEl.setAttribute('width', String(w - 2))
  rectEl.setAttribute('height', String(h - 2))
  rectEl.setAttribute('rx', '15')
  rectEl.setAttribute('ry', '15')
  return rectEl.getTotalLength()
}

export function LifecycleStorySection() {
  const { reducedMotion } = useHomeMotion()
  const sectionRef = useRef<HTMLElement>(null)
  const reportCardRef = useRef<HTMLDivElement>(null)
  const reportBorderSvgRef = useRef<SVGSVGElement>(null)
  const reportBorderRectRef = useRef<SVGRectElement>(null)

  const aiNodeRef = useRef<HTMLDivElement>(null)

  const resolveCardRef = useRef<HTMLDivElement>(null)
  const resolveBorderSvgRef = useRef<SVGSVGElement>(null)
  const resolveBorderRectRef = useRef<SVGRectElement>(null)

  const repairedImgRef = useRef<HTMLDivElement>(null)
  const resolvedBadgeRef = useRef<HTMLSpanElement>(null)
  const resolvedCheckRef = useRef<HTMLSpanElement>(null)

  const wordReportRef = useRef<HTMLSpanElement>(null)
  const lineReportRouteRef = useRef<HTMLSpanElement>(null)
  const wordRouteRef = useRef<HTMLSpanElement>(null)
  const lineRouteResolveRef = useRef<HTMLSpanElement>(null)
  const wordResolveRef = useRef<HTMLSpanElement>(null)

  const pathSeg1Ref = useRef<SVGPathElement>(null)
  const pathSeg2Ref = useRef<SVGPathElement>(null)
  const leadDotRef = useRef<SVGCircleElement>(null)
  const mobilePath1Ref = useRef<SVGPathElement>(null)
  const mobilePath2Ref = useRef<SVGPathElement>(null)

  useEffect(() => {
    const section = sectionRef.current
    if (!section) return

    const seg1 = pathSeg1Ref.current
    const seg2 = pathSeg2Ref.current
    const mob1 = mobilePath1Ref.current
    const mob2 = mobilePath2Ref.current
    const repRect = reportBorderRectRef.current
    const resRect = resolveBorderRectRef.current

    const repPerim = setupCardBorderSvg(reportCardRef.current, reportBorderSvgRef.current, repRect)
    const resPerim = setupCardBorderSvg(resolveCardRef.current, resolveBorderSvgRef.current, resRect)
    const len1 = seg1 ? seg1.getTotalLength() : 200
    const len2 = seg2 ? seg2.getTotalLength() : 200
    const mobLen1 = mob1 ? mob1.getTotalLength() : 110
    const mobLen2 = mob2 ? mob2.getTotalLength() : 110

    if (reducedMotion) {
      ;[
        [repRect, repPerim],
        [resRect, resPerim],
        [seg1, len1],
        [seg2, len2],
        [mob1, mobLen1],
        [mob2, mobLen2],
      ].forEach(([el, l]) => {
        if (!el) return
        const node = el as SVGGeometryElement
        node.style.strokeDasharray = `${l}`
        node.style.strokeDashoffset = '0'
      })
      return
    }

    const mm = gsap.matchMedia()

    // Desktop: Pinned storytelling sequence with scrubbed SVG borders, lines, node, and synchronized word highlights
    mm.add('(min-width: 1024px)', () => {
      if (!seg1 || !seg2 || !repRect || !resRect) return

      gsap.set(repRect, { strokeDasharray: repPerim, strokeDashoffset: repPerim })
      gsap.set(resRect, { strokeDasharray: resPerim, strokeDashoffset: resPerim })
      gsap.set(seg1, { strokeDasharray: len1, strokeDashoffset: len1 })
      gsap.set(seg2, { strokeDasharray: len2, strokeDashoffset: len2 })
      gsap.set(leadDotRef.current, { opacity: 0 })

      gsap.set(reportCardRef.current, { y: 18, opacity: 0.72, boxShadow: '0 24px 60px -24px rgba(0,0,0,0.8)' })
      gsap.set(aiNodeRef.current, { scale: 0.94, borderColor: '#303C32', boxShadow: '0 0 0 rgba(213,246,74,0)' })
      gsap.set(resolveCardRef.current, { boxShadow: '0 24px 60px -24px rgba(0,0,0,0.8)' })
      gsap.set(repairedImgRef.current, { opacity: 0 })
      gsap.set(resolvedCheckRef.current, { scale: 0, opacity: 0 })
      gsap.set(resolvedBadgeRef.current, { opacity: 0.5 })

      gsap.set([wordReportRef.current, wordRouteRef.current, wordResolveRef.current], { color: '#F5F5ED' })
      gsap.set([lineReportRouteRef.current, lineRouteResolveRef.current], { scaleX: 0, transformOrigin: 'left center' })

      const proxy = { p1: 0, p2: 0 }

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: '+=185%',
          pin: true,
          scrub: 0.65,
          anticipatePin: 1,
        },
      })

      // 1. Reported card enters cleanly
      tl.to(reportCardRef.current, { y: 0, opacity: 1, duration: 0.08, ease: 'power2.out' }, 0)

      // 2. Electric-lime perimeter traces around Reported card -> soft glow -> "Report." turns lime
      tl.to(repRect, { strokeDashoffset: 0, duration: 0.2, ease: 'none' }, 0.08)
      tl.to(
        reportCardRef.current,
        { boxShadow: '0 0 34px -12px rgba(213, 246, 74, 0.35)', duration: 0.08 },
        0.26,
      )
      tl.to(wordReportRef.current, { color: '#D5F64A', duration: 0.08, ease: 'power1.inOut' }, 0.25)

      // 3. Connecting line draws toward AI node + "Report. — Route." horizontal bar fills with lime
      tl.to(leadDotRef.current, { opacity: 1, duration: 0.03 }, 0.3)
      tl.to(
        proxy,
        {
          p1: 1,
          duration: 0.22,
          ease: 'none',
          onUpdate: () => {
            seg1.style.strokeDashoffset = String(len1 * (1 - proxy.p1))
            const pt = seg1.getPointAtLength(Math.min(len1, Math.max(0, len1 * proxy.p1)))
            leadDotRef.current?.setAttribute('cx', String(pt.x))
            leadDotRef.current?.setAttribute('cy', String(pt.y))
          },
        },
        0.3,
      )
      tl.to(lineReportRouteRef.current, { scaleX: 1, duration: 0.2, ease: 'none' }, 0.32)

      // 4. AI node illuminates + "Route." transitions from ivory to electric lime
      tl.to(
        aiNodeRef.current,
        {
          scale: 1.05,
          borderColor: '#D5F64A',
          boxShadow: '0 0 34px -4px rgba(213, 246, 74, 0.45)',
          duration: 0.09,
          ease: 'power2.out',
        },
        0.51,
      )
      tl.to(wordRouteRef.current, { color: '#D5F64A', duration: 0.09, ease: 'power1.inOut' }, 0.51)

      // 5. Line continues toward Resolved card + "Route. — Resolve." bar fills with lime
      tl.to(
        proxy,
        {
          p2: 1,
          duration: 0.22,
          ease: 'none',
          onUpdate: () => {
            seg2.style.strokeDashoffset = String(len2 * (1 - proxy.p2))
            const pt = seg2.getPointAtLength(Math.min(len2, Math.max(0, len2 * proxy.p2)))
            leadDotRef.current?.setAttribute('cx', String(pt.x))
            leadDotRef.current?.setAttribute('cy', String(pt.y))
          },
        },
        0.58,
      )
      tl.to(lineRouteResolveRef.current, { scaleX: 1, duration: 0.2, ease: 'none' }, 0.59)
      tl.to(leadDotRef.current, { opacity: 0, duration: 0.04 }, 0.79)

      // 6. Resolved card rounded border progressively traces around the card + streetlight turns lit + checkmark + "Resolve." -> lime
      tl.to(resRect, { strokeDashoffset: 0, duration: 0.18, ease: 'none' }, 0.78)
      tl.to(repairedImgRef.current, { opacity: 1, duration: 0.14, ease: 'power1.inOut' }, 0.8)
      tl.to(resolvedBadgeRef.current, { opacity: 1, duration: 0.1 }, 0.84)
      tl.to(resolvedCheckRef.current, { scale: 1, opacity: 1, duration: 0.1, ease: 'back.out(2)' }, 0.88)
      tl.to(
        resolveCardRef.current,
        { boxShadow: '0 0 40px -10px rgba(213, 246, 74, 0.38)', duration: 0.1 },
        0.9,
      )
      tl.to(wordResolveRef.current, { color: '#D5F64A', duration: 0.1, ease: 'power1.inOut' }, 0.9)
    })

    // Mobile/Tablet: Vertical flow with progressive scrubbed borders, connecting lines, and synchronized word highlights
    mm.add('(max-width: 1023px)', () => {
      if (!repRect || !resRect || !mob1 || !mob2) return
      gsap.set(repRect, { strokeDasharray: repPerim, strokeDashoffset: repPerim })
      gsap.set(resRect, { strokeDasharray: resPerim, strokeDashoffset: resPerim })
      gsap.set(mob1, { strokeDasharray: mobLen1, strokeDashoffset: mobLen1 })
      gsap.set(mob2, { strokeDasharray: mobLen2, strokeDashoffset: mobLen2 })
      gsap.set(repairedImgRef.current, { opacity: 0 })
      gsap.set(resolvedCheckRef.current, { scale: 0, opacity: 0 })
      gsap.set([wordReportRef.current, wordRouteRef.current, wordResolveRef.current], { color: '#F5F5ED' })
      gsap.set([lineReportRouteRef.current, lineRouteResolveRef.current], { scaleX: 0, transformOrigin: 'left center' })

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 68%',
          end: 'bottom 58%',
          scrub: 0.65,
        },
      })

      tl.to(repRect, { strokeDashoffset: 0, duration: 0.22, ease: 'none' }, 0)
        .to(wordReportRef.current, { color: '#D5F64A', duration: 0.1 }, 0.18)
        .to(mob1, { strokeDashoffset: 0, duration: 0.22, ease: 'none' }, 0.22)
        .to(lineReportRouteRef.current, { scaleX: 1, duration: 0.18, ease: 'none' }, 0.26)
        .to(
          aiNodeRef.current,
          { borderColor: '#D5F64A', boxShadow: '0 0 26px -4px rgba(213, 246, 74, 0.42)', duration: 0.12 },
          0.44,
        )
        .to(wordRouteRef.current, { color: '#D5F64A', duration: 0.1 }, 0.44)
        .to(mob2, { strokeDashoffset: 0, duration: 0.22, ease: 'none' }, 0.54)
        .to(lineRouteResolveRef.current, { scaleX: 1, duration: 0.18, ease: 'none' }, 0.58)
        .to(resRect, { strokeDashoffset: 0, duration: 0.22, ease: 'none' }, 0.74)
        .to(repairedImgRef.current, { opacity: 1, duration: 0.15 }, 0.78)
        .to(resolvedCheckRef.current, { scale: 1, opacity: 1, duration: 0.12 }, 0.84)
        .to(wordResolveRef.current, { color: '#D5F64A', duration: 0.12 }, 0.88)
    })

    return () => mm.revert()
  }, [reducedMotion])

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      aria-labelledby="lifecycle-heading"
      className="relative flex min-h-[100dvh] w-full flex-col justify-center overflow-hidden bg-[#111714] py-20 lg:py-24"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-1/2 h-[420px] w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#D5F64A]/[0.03] blur-[110px]"
      />

      <div className="relative z-10 mx-auto w-full max-w-[1380px] px-5 sm:px-8 lg:px-12">
        <div className="relative mx-auto max-w-6xl">
          {/* Desktop Curved SVG Connector Layer */}
          <svg
            aria-hidden
            viewBox="0 0 1100 260"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
          >
            <defs>
              <filter id="lime-lead-glow" x="-100%" y="-100%" width="300%" height="300%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <path
              d="M 358 130 C 425 130, 445 130, 512 130"
              fill="none"
              stroke="#303C32"
              strokeWidth="2"
              strokeDasharray="4 6"
            />
            <path
              d="M 588 130 C 655 130, 675 130, 742 130"
              fill="none"
              stroke="#303C32"
              strokeWidth="2"
              strokeDasharray="4 6"
            />

            <path
              ref={pathSeg1Ref}
              d="M 358 130 C 415 114, 448 146, 512 130"
              fill="none"
              stroke="#D5F64A"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              ref={pathSeg2Ref}
              d="M 588 130 C 645 114, 678 146, 742 130"
              fill="none"
              stroke="#D5F64A"
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            <circle
              ref={leadDotRef}
              cx="358"
              cy="130"
              r="5.5"
              fill="#D5F64A"
              filter="url(#lime-lead-glow)"
            />
          </svg>

          {/* Mobile Vertical Connector Tracks */}
          <svg
            aria-hidden
            viewBox="0 0 24 240"
            className="pointer-events-none absolute top-24 bottom-24 left-1/2 z-0 h-[calc(100%-12rem)] w-6 -translate-x-1/2 lg:hidden"
          >
            <path d="M12 0 L12 110" stroke="#303C32" strokeWidth="2" strokeDasharray="4 6" fill="none" />
            <path d="M12 130 L12 240" stroke="#303C32" strokeWidth="2" strokeDasharray="4 6" fill="none" />
            <path ref={mobilePath1Ref} d="M12 0 L12 110" stroke="#D5F64A" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            <path ref={mobilePath2Ref} d="M12 130 L12 240" stroke="#D5F64A" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          </svg>

          <div className="relative z-10 grid items-center gap-10 lg:grid-cols-[1fr_auto_1fr] lg:gap-14">
            {/* 1. Reported Complaint Card with SVG Animated Lime Border */}
            <div
              ref={reportCardRef}
              className="relative mx-auto w-full max-w-[360px] rounded-2xl border border-[#303C32] bg-[#19211C]/95 p-4 backdrop-blur-md lg:-rotate-1"
            >
              <svg
                ref={reportBorderSvgRef}
                aria-hidden
                className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
              >
                <rect
                  ref={reportBorderRectRef}
                  fill="none"
                  stroke="#D5F64A"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              <div className="relative z-10 flex items-center gap-3.5">
                <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-[#303C32]">
                  <Image
                    src="/images/home/streetlight-broken.jpg"
                    alt="Unlit non-working campus streetlight at dusk"
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#303C32] bg-[#111714] px-2.5 py-0.5 text-[11px] font-medium text-[#A3ACA5]">
                    <AlertCircle className="size-3 text-[#F2BA49]" aria-hidden />
                    Issue reported
                  </span>
                  <h3 className="mt-2 truncate text-sm font-bold text-[#F5F5ED]">
                    Non-working street light
                  </h3>
                  <p className="mt-1 flex items-center gap-1 text-xs text-[#A3ACA5]">
                    <MapPin className="size-3 shrink-0 text-[#A3ACA5]" aria-hidden />
                    Academic Block Walkway
                  </p>
                </div>
              </div>
            </div>

            {/* 2. Central AI Routing Node */}
            <div className="flex justify-center">
              <div
                ref={aiNodeRef}
                className="flex size-16 items-center justify-center rounded-full border border-[#303C32] bg-[#19211C] text-[#D5F64A]"
                aria-label="Central AI Routing Node"
              >
                <GitBranch className="size-6" aria-hidden />
              </div>
            </div>

            {/* 3. Resolved Complaint Card with SVG Animated Lime Border */}
            <div
              ref={resolveCardRef}
              className="relative mx-auto w-full max-w-[360px] rounded-2xl border border-[#303C32] bg-[#19211C]/95 p-4 backdrop-blur-md lg:rotate-1"
            >
              <svg
                ref={resolveBorderSvgRef}
                aria-hidden
                className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
              >
                <rect
                  ref={resolveBorderRectRef}
                  fill="none"
                  stroke="#D5F64A"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              <div className="relative z-10 flex items-center gap-3.5">
                <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-[#303C32]">
                  <Image
                    src="/images/home/streetlight-broken.jpg"
                    alt="Campus streetlight before repair"
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                  <div ref={repairedImgRef} className="absolute inset-0">
                    <Image
                      src="/images/home/streetlight-fixed.jpg"
                      alt="Repaired campus streetlight glowing warmly at dusk"
                      fill
                      sizes="96px"
                      className="object-cover"
                    />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <span
                    ref={resolvedBadgeRef}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#65D98B]/40 bg-[#65D98B]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#65D98B]"
                  >
                    <span
                      ref={resolvedCheckRef}
                      className="inline-flex size-3.5 items-center justify-center rounded-full bg-[#D5F64A] text-[#111714]"
                    >
                      <Check className="size-2.5" strokeWidth={3} aria-hidden />
                    </span>
                    Resolved
                  </span>
                  <h3 className="mt-2 truncate text-sm font-bold text-[#F5F5ED]">
                    Non-working street light
                  </h3>
                  <p className="mt-1 flex items-center gap-1 text-xs text-[#A3ACA5]">
                    <MapPin className="size-3 shrink-0 text-[#D5F64A]" aria-hidden />
                    Electrical · Fixed in 4h
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Synchronized Lifecycle Words + Progressive Lime Connectors */}
        <h2
          id="lifecycle-heading"
          className="mt-14 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-center font-extrabold tracking-[-0.04em] sm:mt-16 lg:mt-20 lg:gap-x-8"
          style={{ fontSize: 'clamp(2.25rem, 6.2vw, 5.25rem)', lineHeight: 1 }}
        >
          <span ref={wordReportRef} className={reducedMotion ? 'text-[#D5F64A]' : 'text-[#F5F5ED]'}>
            Report.
          </span>

          <span
            aria-hidden
            className="relative hidden h-[2.5px] w-12 overflow-hidden rounded-full bg-[#303C32] sm:inline-block"
          >
            <span
              ref={lineReportRouteRef}
              className="absolute inset-0 rounded-full bg-[#D5F64A]"
            />
          </span>

          <span ref={wordRouteRef} className={reducedMotion ? 'text-[#D5F64A]' : 'text-[#F5F5ED]'}>
            Route.
          </span>

          <span
            aria-hidden
            className="relative hidden h-[2.5px] w-12 overflow-hidden rounded-full bg-[#303C32] sm:inline-block"
          >
            <span
              ref={lineRouteResolveRef}
              className="absolute inset-0 rounded-full bg-[#D5F64A]"
            />
          </span>

          <span ref={wordResolveRef} className={reducedMotion ? 'text-[#D5F64A]' : 'text-[#F5F5ED]'}>
            Resolve.
          </span>
        </h2>

        <p className="mx-auto mt-5 max-w-xl text-center text-sm text-[#A3ACA5] sm:text-base">
          One continuous path from a student report to verified campus repair.
        </p>
      </div>
    </section>
  )
}
