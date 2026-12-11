'use client'

import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Check, Cpu, Droplets, Laptop, Loader2, Shield, Sparkles, Wifi, Wrench, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useHomeMotion } from '@/components/home/motion-provider'
import type { TriageAnalysis } from '@/lib/types'

gsap.registerPlugin(ScrollTrigger)

const ROUTING_SCENARIOS = [
  {
    id: 'IT',
    name: 'IT Services',
    complaint: 'Wi-Fi not working in Library',
    location: 'Central Library · Floor 2',
    icon: Laptop,
  },
  {
    id: 'Electrical',
    name: 'Electrical Maintenance',
    complaint: 'Classroom lights not working',
    location: 'Academic Block A · Room 204',
    icon: Wrench,
  },
  {
    id: 'Plumbing',
    name: 'Plumbing',
    complaint: 'Water leakage in washroom',
    location: 'Hostel Block B · Floor 2',
    icon: Droplets,
  },
  {
    id: 'Security',
    name: 'Campus Security',
    complaint: 'Campus gate access issue',
    location: 'Main Gate & Parking',
    icon: Shield,
  },
] as const

const sampleIncidents = [
  {
    label: 'Wi-Fi Outage · Library',
    title: 'Wi-Fi not working in Library',
    location: 'Central Library · Floor 2',
  },
  {
    label: 'Electrical Fault · Block A',
    title: 'Classroom lights not working in Academic Block A',
    location: 'Academic Block A · Room 204',
  },
  {
    label: 'Water Leakage · Hostel B',
    title: 'Water leakage in washroom Hostel Block B Floor 2',
    location: 'Hostel Block B · Floor 2',
  },
  {
    label: 'Security Access · Main Gate',
    title: 'Campus gate access issue at Main Gate',
    location: 'Main Gate & Parking',
  },
]

function buildCubicHorizontal(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.max(30, Math.abs(x2 - x1) * 0.5)
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`
}

function buildCubicVertical(x1: number, y1: number, x2: number, y2: number): string {
  const dy = Math.max(20, Math.abs(y2 - y1) * 0.5)
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${(y1 + dy).toFixed(1)}, ${x2.toFixed(1)} ${(y2 - dy).toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`
}

function sizeRectToCard(cardEl: HTMLElement | null, svgEl: SVGSVGElement | null, rectEl: SVGRectElement | null): number {
  if (!cardEl || !svgEl || !rectEl) return 700
  const w = Math.max(180, Math.round(cardEl.offsetWidth))
  const h = Math.max(44, Math.round(cardEl.offsetHeight))
  svgEl.setAttribute('viewBox', `0 0 ${w} ${h}`)
  rectEl.setAttribute('x', '1')
  rectEl.setAttribute('y', '1')
  rectEl.setAttribute('width', String(w - 2))
  rectEl.setAttribute('height', String(h - 2))
  rectEl.setAttribute('rx', '12')
  rectEl.setAttribute('ry', '12')
  return rectEl.getTotalLength()
}

export function AiRoutingSection() {
  const { reducedMotion } = useHomeMotion()
  const sectionRef = useRef<HTMLElement>(null)
  const diagramWrapRef = useRef<HTMLDivElement>(null)
  const svgLayerRef = useRef<SVGSVGElement>(null)

  const complaintCardRef = useRef<HTMLDivElement>(null)
  const complaintTextRefs = useRef<Array<HTMLDivElement | null>>([])
  const hubRef = useRef<HTMLDivElement>(null)

  const baseInPathRef = useRef<SVGPathElement>(null)
  const inPathRef = useRef<SVGPathElement>(null)
  const baseBranchRefs = useRef<Array<SVGPathElement | null>>([])
  const branchRefs = useRef<Array<SVGPathElement | null>>([])
  const leadDotRef = useRef<SVGCircleElement>(null)

  const deptCardRefs = useRef<Array<HTMLDivElement | null>>([])
  const deptBorderSvgRefs = useRef<Array<SVGSVGElement | null>>([])
  const deptBorderRectRefs = useRef<Array<SVGRectElement | null>>([])
  const deptCheckRefs = useRef<Array<HTMLSpanElement | null>>([])

  const [activeRouteIdx, setActiveRouteIdx] = useState(0)
  const [demoOpen, setDemoOpen] = useState(false)
  const [titleInput, setTitleInput] = useState(sampleIncidents[0].title)
  const [locationInput, setLocationInput] = useState(sampleIncidents[0].location)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<(TriageAnalysis & { engine?: string }) | null>(null)
  const [demoError, setDemoError] = useState<string | null>(null)

  useEffect(() => {
    const section = sectionRef.current
    const wrap = diagramWrapRef.current
    const svg = svgLayerRef.current
    if (!section || !wrap || !svg) return

    const updateSvgGeometry = () => {
      const wrapRect = wrap.getBoundingClientRect()
      const compRect = complaintCardRef.current?.getBoundingClientRect()
      const hubRect = hubRef.current?.getBoundingClientRect()
      if (!compRect || !hubRect) return { inLen: 180, branchLens: [220, 220, 220, 220] }

      const w = Math.max(280, Math.round(wrapRect.width))
      const h = Math.max(260, Math.round(wrapRect.height))
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`)

      const isDesktop = window.innerWidth >= 1024
      let inD = ''
      if (isDesktop) {
        const x1 = compRect.right - wrapRect.left
        const y1 = compRect.top + compRect.height / 2 - wrapRect.top
        const x2 = hubRect.left - wrapRect.left
        const y2 = hubRect.top + hubRect.height / 2 - wrapRect.top
        inD = buildCubicHorizontal(x1, y1, x2, y2)
      } else {
        const x1 = compRect.left + compRect.width / 2 - wrapRect.left
        const y1 = compRect.bottom - wrapRect.top
        const x2 = hubRect.left + hubRect.width / 2 - wrapRect.left
        const y2 = hubRect.top - wrapRect.top
        inD = buildCubicVertical(x1, y1, x2, y2)
      }
      baseInPathRef.current?.setAttribute('d', inD)
      inPathRef.current?.setAttribute('d', inD)
      const inLen = inPathRef.current?.getTotalLength() ?? 180

      const branchLens: number[] = []
      ROUTING_SCENARIOS.forEach((_, idx) => {
        const cardEl = deptCardRefs.current[idx]
        const cardRect = cardEl?.getBoundingClientRect()
        if (!cardRect) {
          branchLens.push(220)
          return
        }
        let d = ''
        if (isDesktop) {
          const sx = hubRect.right - wrapRect.left
          const sy = hubRect.top + hubRect.height / 2 - wrapRect.top
          const ex = cardRect.left - wrapRect.left
          const ey = cardRect.top + cardRect.height / 2 - wrapRect.top
          d = buildCubicHorizontal(sx, sy, ex, ey)
        } else {
          const sx = hubRect.left + hubRect.width / 2 - wrapRect.left
          const sy = hubRect.bottom - wrapRect.top
          const ex = cardRect.left + cardRect.width / 2 - wrapRect.left
          const ey = cardRect.top - wrapRect.top
          d = buildCubicVertical(sx, sy, ex, ey)
        }
        baseBranchRefs.current[idx]?.setAttribute('d', d)
        branchRefs.current[idx]?.setAttribute('d', d)
        branchLens.push(branchRefs.current[idx]?.getTotalLength() ?? 220)
      })

      return { inLen, branchLens }
    }

    const { inLen, branchLens } = updateSvgGeometry()
    const cardPerims = ROUTING_SCENARIOS.map((_, i) =>
      sizeRectToCard(deptCardRefs.current[i], deptBorderSvgRefs.current[i], deptBorderRectRefs.current[i]),
    )

    if (reducedMotion) {
      if (inPathRef.current) {
        inPathRef.current.style.strokeDasharray = `${inLen}`
        inPathRef.current.style.strokeDashoffset = '0'
      }
      branchRefs.current.forEach((p, idx) => {
        if (!p) return
        p.style.strokeDasharray = `${branchLens[idx]}`
        p.style.strokeDashoffset = '0'
      })
      deptBorderRectRefs.current.forEach((r, idx) => {
        if (!r) return
        r.style.strokeDasharray = `${cardPerims[idx]}`
        r.style.strokeDashoffset = '0'
      })
      return
    }

    const mm = gsap.matchMedia()

    const buildRoutingTimeline = (isDesktop: boolean) => {
      const geo = updateSvgGeometry()
      const perims = ROUTING_SCENARIOS.map((_, i) =>
        sizeRectToCard(deptCardRefs.current[i], deptBorderSvgRefs.current[i], deptBorderRectRefs.current[i]),
      )

      const inPath = inPathRef.current
      if (!inPath) return

      gsap.set(inPath, { strokeDasharray: geo.inLen, strokeDashoffset: geo.inLen, strokeOpacity: 1 })
      branchRefs.current.forEach((p, idx) => {
        if (!p) return
        gsap.set(p, { strokeDasharray: geo.branchLens[idx], strokeDashoffset: geo.branchLens[idx], strokeOpacity: 1 })
      })
      deptBorderRectRefs.current.forEach((r, idx) => {
        if (!r) return
        gsap.set(r, { strokeDasharray: perims[idx], strokeDashoffset: perims[idx], strokeOpacity: 1 })
      })
      deptCardRefs.current.forEach((c) => {
        if (!c) return
        gsap.set(c, { boxShadow: '0 0 0 rgba(213, 246, 74, 0)' })
      })
      deptCheckRefs.current.forEach((chk) => {
        if (!chk) return
        gsap.set(chk, { scale: 0, opacity: 0 })
      })
      complaintTextRefs.current.forEach((el, idx) => {
        if (!el) return
        gsap.set(el, { opacity: idx === 0 ? 1 : 0, y: idx === 0 ? 0 : 8 })
      })
      gsap.set(hubRef.current, { borderColor: '#303C32', boxShadow: '0 0 0 rgba(213,246,74,0)' })
      gsap.set(leadDotRef.current, { opacity: 0 })

      const proxy = { inP: 0, b0: 0, b1: 0, b2: 0, b3: 0 }
      const moveDot = (pathEl: SVGPathElement | null, len: number, p: number) => {
        if (!pathEl || !leadDotRef.current) return
        const pt = pathEl.getPointAtLength(Math.min(len, Math.max(0, len * p)))
        leadDotRef.current.setAttribute('cx', String(pt.x))
        leadDotRef.current.setAttribute('cy', String(pt.y))
      }

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: isDesktop ? 'top top' : 'top 72%',
          end: isDesktop ? '+=230%' : 'bottom 55%',
          pin: isDesktop,
          scrub: 0.65,
          anticipatePin: isDesktop ? 1 : 0,
          onUpdate: (self) => {
            const prog = self.progress
            const nextIdx = prog < 0.34 ? 0 : prog < 0.55 ? 1 : prog < 0.76 ? 2 : 3
            setActiveRouteIdx((curr) => (curr === nextIdx ? curr : nextIdx))
          },
        },
      })

      // Stage 0 (0.00 - 0.14): Complaint card -> AI Routing hub illuminates
      tl.to(leadDotRef.current, { opacity: 1, duration: 0.02 }, 0.01)
      tl.to(
        proxy,
        {
          inP: 1,
          duration: 0.12,
          ease: 'none',
          onUpdate: () => {
            inPath.style.strokeDashoffset = String(geo.inLen * (1 - proxy.inP))
            moveDot(inPath, geo.inLen, proxy.inP)
          },
        },
        0.01,
      )
      tl.to(
        hubRef.current,
        {
          borderColor: '#D5F64A',
          boxShadow: '0 0 34px -4px rgba(213, 246, 74, 0.45)',
          duration: 0.05,
        },
        0.12,
      )

      // 4 progressive department routing stages (0.14..0.98)
      const stageSpan = 0.21
      ROUTING_SCENARIOS.forEach((_, idx) => {
        const startAt = 0.15 + idx * stageSpan
        const bKey = `b${idx}` as 'b0' | 'b1' | 'b2' | 'b3'
        const pathEl = branchRefs.current[idx]
        const rectEl = deptBorderRectRefs.current[idx]
        const cardEl = deptCardRefs.current[idx]
        const chkEl = deptCheckRefs.current[idx]
        const len = geo.branchLens[idx]

        // Cross-fade displayed example complaint cleanly
        if (idx > 0) {
          tl.to(complaintTextRefs.current[idx - 1], { opacity: 0, y: -6, duration: 0.035 }, startAt - 0.01)
          tl.to(complaintTextRefs.current[idx], { opacity: 1, y: 0, duration: 0.04 }, startAt)
          // Dim previous department glow slightly while keeping lime trail + checkmark visible
          const prevPath = branchRefs.current[idx - 1]
          const prevCard = deptCardRefs.current[idx - 1]
          const prevRect = deptBorderRectRefs.current[idx - 1]
          if (prevPath) tl.to(prevPath, { strokeOpacity: 0.55, duration: 0.04 }, startAt)
          if (prevRect) tl.to(prevRect, { strokeOpacity: 0.5, duration: 0.04 }, startAt)
          if (prevCard) tl.to(prevCard, { boxShadow: '0 0 14px -8px rgba(213, 246, 74, 0.18)', duration: 0.04 }, startAt)
        }

        if (pathEl) {
          tl.to(
            proxy,
            {
              [bKey]: 1,
              duration: 0.11,
              ease: 'none',
              onUpdate: () => {
                pathEl.style.strokeDashoffset = String(len * (1 - proxy[bKey]))
                moveDot(pathEl, len, proxy[bKey])
              },
            },
            startAt,
          )
        }

        if (rectEl) {
          tl.to(rectEl, { strokeDashoffset: 0, duration: 0.08, ease: 'none' }, startAt + 0.09)
        }
        if (cardEl) {
          tl.to(cardEl, { boxShadow: '0 0 32px -10px rgba(213, 246, 74, 0.38)', duration: 0.06 }, startAt + 0.11)
        }
        if (chkEl) {
          tl.to(chkEl, { scale: 1, opacity: 1, duration: 0.06, ease: 'back.out(2)' }, startAt + 0.12)
        }
      })

      tl.to(leadDotRef.current, { opacity: 0, duration: 0.03 }, 0.96)
    }

    mm.add('(min-width: 1024px)', () => {
      buildRoutingTimeline(true)
    })

    mm.add('(max-width: 1023px)', () => {
      buildRoutingTimeline(false)
    })

    return () => mm.revert()
  }, [reducedMotion])

  async function runTriageDemo(customTitle = titleInput, customLocation = locationInput) {
    setLoading(true)
    setDemoError(null)
    try {
      const res = await fetch('/api/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: customTitle.trim(),
          location: customLocation.trim(),
          details: customTitle.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error ?? 'Could not analyze sample complaint.')
      setResult(data)
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : 'Unable to run AI analysis right now.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section
      ref={sectionRef}
      aria-labelledby="routing-heading"
      className="relative flex min-h-[92dvh] flex-col justify-center overflow-hidden bg-[#111714] py-20 sm:py-24"
    >
      <div className="mx-auto w-full max-w-[1380px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <h2
              id="routing-heading"
              className="font-extrabold tracking-[-0.045em] text-[#F5F5ED]"
              style={{ fontSize: 'clamp(2.5rem, 6vw, 5rem)', lineHeight: 0.96 }}
            >
              The right team.
              <span className="block italic text-[#D5F64A]">Every time.</span>
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#A3ACA5] sm:text-base">
              Complaints are categorized, prioritized, and routed to the right campus department automatically.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
            <span className="rounded-full border border-[#303C32] bg-[#19211C]/70 px-3.5 py-1.5 text-[11px] font-medium text-[#A3ACA5]">
              Demo: 4 routing paths ({activeRouteIdx + 1}/4)
            </span>
            <button
              type="button"
              onClick={() => {
                const next = !demoOpen
                setDemoOpen(next)
                if (next && !result) void runTriageDemo()
              }}
              aria-expanded={demoOpen}
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-[#303C32] bg-[#19211C] px-5 text-xs font-semibold text-[#F5F5ED] transition-all hover:border-[#D5F64A] hover:text-[#D5F64A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A]"
            >
              <Sparkles className="size-3.5 text-[#D5F64A]" aria-hidden />
              {demoOpen ? 'Hide AI analysis demo' : 'Try AI analysis'}
            </button>
          </div>
        </div>

        {/* Visual Routing Diagram */}
        <div
          ref={diagramWrapRef}
          className="relative mt-10 rounded-3xl border border-[#303C32] bg-[#0A100D]/85 p-6 sm:p-10"
        >
          {/* Precision-Aligned Dynamic SVG Path Layer */}
          <svg
            ref={svgLayerRef}
            aria-hidden
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          >
            <defs>
              <filter id="routing-lead-glow" x="-100%" y="-100%" width="300%" height="300%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Static muted dashed tracks */}
            <path ref={baseInPathRef} stroke="#303C32" strokeWidth="1.5" strokeDasharray="4 5" fill="none" />
            {ROUTING_SCENARIOS.map((s, idx) => (
              <path
                key={`base-${s.id}`}
                ref={(el) => {
                  baseBranchRefs.current[idx] = el
                }}
                stroke="#303C32"
                strokeWidth="1.5"
                strokeDasharray="4 5"
                fill="none"
              />
            ))}

            {/* Active scroll-controlled electric-lime paths */}
            <path
              ref={inPathRef}
              stroke="#D5F64A"
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
            />
            {ROUTING_SCENARIOS.map((s, idx) => (
              <path
                key={`active-${s.id}`}
                ref={(el) => {
                  branchRefs.current[idx] = el
                }}
                stroke="#D5F64A"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
              />
            ))}

            <circle
              ref={leadDotRef}
              cx="0"
              cy="0"
              r="5"
              fill="#D5F64A"
              filter="url(#routing-lead-glow)"
            />
          </svg>

          <div className="relative z-10 grid items-center gap-10 lg:grid-cols-[1fr_auto_1fr] lg:gap-14">
            {/* Left: Synchronized Example Complaint Card */}
            <div
              ref={complaintCardRef}
              className="mx-auto w-full max-w-sm rounded-2xl border border-[#303C32] bg-[#19211C] p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-[#A3ACA5] uppercase">
                  <Wifi className="size-3.5 text-[#D5F64A]" aria-hidden />
                  Example Complaint
                </span>
                <span className="font-mono text-[10px] font-semibold text-[#D5F64A]">
                  Route {activeRouteIdx + 1}/4
                </span>
              </div>

              <div className="relative mt-3 h-[56px]">
                {ROUTING_SCENARIOS.map((sc, idx) => (
                  <div
                    key={sc.id}
                    ref={(el) => {
                      complaintTextRefs.current[idx] = el
                    }}
                    className="absolute inset-0 flex flex-col justify-center"
                    style={{ opacity: reducedMotion ? (idx === 0 ? 1 : 0) : idx === 0 ? 1 : 0 }}
                  >
                    <p className="truncate text-base font-bold text-[#F5F5ED]">{sc.complaint}</p>
                    <p className="mt-1 truncate text-xs text-[#A3ACA5]">{sc.location}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Center: AI Routing Hub */}
            <div className="flex justify-center">
              <div
                ref={hubRef}
                className="flex flex-col items-center gap-1.5 rounded-2xl border border-[#303C32] bg-[#19211C] px-5 py-4 text-center"
              >
                <Cpu className="size-5 text-[#D5F64A]" aria-hidden />
                <span className="text-xs font-bold text-[#F5F5ED]">AI Routing</span>
              </div>
            </div>

            {/* Right: 4 Illuminated Department Cards with Animated Borders */}
            <div className="mx-auto flex w-full max-w-sm flex-col gap-3">
              {ROUTING_SCENARIOS.map((dept, idx) => {
                const Icon = dept.icon
                return (
                  <div
                    key={dept.id}
                    ref={(el) => {
                      deptCardRefs.current[idx] = el
                    }}
                    className="relative flex items-center justify-between rounded-xl border border-[#303C32] bg-[#19211C] px-4 py-3.5 text-[#F5F5ED]"
                  >
                    <svg
                      ref={(el) => {
                        deptBorderSvgRefs.current[idx] = el
                      }}
                      aria-hidden
                      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                    >
                      <rect
                        ref={(el) => {
                          deptBorderRectRefs.current[idx] = el
                        }}
                        fill="none"
                        stroke="#D5F64A"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>

                    <span className="relative z-10 flex items-center gap-3 text-sm font-semibold">
                      <Icon className="size-4 text-[#D5F64A]" aria-hidden />
                      {dept.name}
                    </span>

                    <div className="relative z-10 flex size-5 items-center justify-center">
                      <span className="size-4 rounded-full border border-[#303C32]" aria-hidden />
                      <span
                        ref={(el) => {
                          deptCheckRefs.current[idx] = el
                        }}
                        className="absolute inset-0 flex items-center justify-center rounded-full bg-[#D5F64A] text-[#111714]"
                      >
                        <Check className="size-3" strokeWidth={3} aria-hidden />
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Expandable Real /api/triage Sandbox */}
        {demoOpen && (
          <div className="mt-6 rounded-3xl border border-[#303C32] bg-[#19211C] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#303C32] pb-4">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-[#D5F64A] uppercase">
                  Interactive AI Analysis
                </p>
                <h3 className="mt-1 text-lg font-bold text-[#F5F5ED]">
                  Test ResolveX Bilingual Triage &amp; Department Routing
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close AI analysis demo"
                onClick={() => setDemoOpen(false)}
                className="flex size-8 items-center justify-center rounded-full border border-[#303C32] text-[#A3ACA5] hover:text-[#F5F5ED]"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            <div className="mt-5 grid gap-6 lg:grid-cols-12">
              <div className="flex flex-col gap-3 lg:col-span-6">
                <div className="flex flex-wrap gap-2">
                  {sampleIncidents.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => {
                        setTitleInput(sample.title)
                        setLocationInput(sample.location)
                        void runTriageDemo(sample.title, sample.location)
                      }}
                      className="rounded-full border border-[#303C32] bg-[#111714] px-3 py-1.5 text-[11px] font-semibold text-[#A3ACA5] transition-colors hover:border-[#D5F64A] hover:text-[#F5F5ED]"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>

                <input
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Describe any campus issue (English or Hindi)..."
                  aria-label="Sample complaint issue"
                  className="h-11 rounded-xl border border-[#303C32] bg-[#111714] px-4 text-sm text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
                />
                <input
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  placeholder="Campus location (e.g. Central Library · Floor 2)"
                  aria-label="Sample complaint location"
                  className="h-11 rounded-xl border border-[#303C32] bg-[#111714] px-4 text-sm text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
                />
                <button
                  type="button"
                  disabled={loading || !titleInput.trim()}
                  onClick={() => void runTriageDemo()}
                  className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-full bg-[#D5F64A] px-6 text-xs font-bold text-[#111714] transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {loading && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                  Run AI Analysis
                </button>
              </div>

              <div className="rounded-2xl border border-[#303C32] bg-[#111714] p-5 lg:col-span-6">
                {demoError ? (
                  <p className="text-xs text-[#F87171]">{demoError}</p>
                ) : result ? (
                  <div className="flex flex-col gap-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-[#D5F64A]/15 px-3 py-1 font-bold text-[#D5F64A]">
                        Routed to {result.department}
                      </span>
                      <span className="font-mono text-[#A3ACA5]">
                        Priority: {result.priority.toUpperCase()} · ETA {result.estimatedResolutionText}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#F5F5ED]">
                      {result.category} · Assignee: {result.owner}
                    </p>
                    <p className="leading-relaxed text-[#A3ACA5]">{result.summary}</p>
                  </div>
                ) : (
                  <p className="text-xs text-[#A3ACA5]">
                    Choose a preset incident or enter your own campus issue to test real `/api/triage` routing.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
