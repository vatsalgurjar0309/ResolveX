'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowRight, Check, Clock, Loader2, Search, ShieldCheck, UserCheck, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useHomeMotion } from '@/components/home/motion-provider'
import { escalationTierMeta, type EscalationTier, type Priority, type Status } from '@/lib/types'

gsap.registerPlugin(ScrollTrigger)

interface PublicTrackComplaint {
  id: string
  title: string
  location: string
  department: string
  priority: Priority
  status: Status
  escalationTier: EscalationTier
  owner: string
  estimatedResolutionText: string
}

const TIMELINE_STAGES: ReadonlyArray<{ key: Status; label: string }> = [
  { key: 'submitted', label: 'Submitted' },
  { key: 'under_review', label: 'Under review' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'resolved', label: 'Resolved' },
]

const STAGE_ORDER: Status[] = ['submitted', 'under_review', 'assigned', 'in_progress', 'resolved']

const ESCALATION_LADDER = [
  { tier: 0 as EscalationTier, time: '0h', role: escalationTierMeta[0].targetRole, label: escalationTierMeta[0].label, icon: UserCheck },
  { tier: 1 as EscalationTier, time: '24h', role: escalationTierMeta[1].targetRole, label: escalationTierMeta[1].label, icon: Users },
  { tier: 2 as EscalationTier, time: '48h', role: escalationTierMeta[2].targetRole, label: escalationTierMeta[2].label, icon: Clock },
  { tier: 3 as EscalationTier, time: '72h', role: escalationTierMeta[3].targetRole, label: escalationTierMeta[3].label, icon: ShieldCheck },
]

export function TrackerAndEscalationSection() {
  const { reducedMotion } = useHomeMotion()
  const [complaints, setComplaints] = useState<PublicTrackComplaint[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [configured, setConfigured] = useState(true)
  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')

  const escalationRef = useRef<HTMLElement>(null)
  const escalationLineRef = useRef<HTMLDivElement>(null)
  const escalationStepRefs = useRef<Array<HTMLDivElement | null>>([])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetch('/api/campus/track')
      .then((r) => r.json())
      .then((d: { configured?: boolean; complaints?: PublicTrackComplaint[] }) => {
        if (cancelled) return
        setConfigured(d.configured !== false)
        setComplaints(d.complaints ?? [])
      })
      .catch(() => {
        if (!cancelled) setLoadError('Could not load live ticket tracker right now.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const sec = escalationRef.current
    if (!sec || reducedMotion) return

    const ctx = gsap.context(() => {
      const steps = escalationStepRefs.current.filter(Boolean)
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sec,
          start: 'top 70%',
          end: 'center 50%',
          scrub: 0.6,
        },
      })
      tl.fromTo(
        escalationLineRef.current,
        { scaleX: 0 },
        { scaleX: 1, duration: 0.85, ease: 'none', transformOrigin: 'left center' },
        0,
      ).fromTo(
        steps,
        { y: 14, opacity: 0.35 },
        { y: 0, opacity: 1, stagger: 0.18, duration: 0.3, ease: 'power2.out' },
        0.05,
      )
    }, sec)

    return () => ctx.revert()
  }, [reducedMotion])

  const trimmed = (submittedQuery || query).trim().toLowerCase()
  const matched =
    trimmed.length > 0
      ? complaints.find((c) => c.id.toLowerCase() === trimmed) ??
        complaints.find((c) => c.title.toLowerCase().includes(trimmed))
      : complaints[0]

  const currentIdx = matched ? Math.max(0, STAGE_ORDER.indexOf(matched.status)) : -1
  const fillPercent = currentIdx >= 0 ? (currentIdx / (TIMELINE_STAGES.length - 1)) * 100 : 0

  return (
    <>
      {/* SECTION 7: INTERACTIVE COMPLAINT TRACKER */}
      <section id="track" aria-labelledby="track-heading" className="bg-[#0A100D] py-24 sm:py-32">
        <div className="mx-auto grid w-full max-w-[1380px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:px-12">
          <div className="lg:col-span-5">
            <h2
              id="track-heading"
              className="font-extrabold tracking-[-0.045em] text-[#F5F5ED]"
              style={{ fontSize: 'clamp(2.65rem, 6vw, 5.25rem)', lineHeight: 0.96 }}
            >
              Track
              <span className="block text-[#D5F64A]">your issue.</span>
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#A3ACA5] sm:text-base">
              Enter your ticket ID to inspect live dispatch progress across all five campus resolution stages.
            </p>

            {/* Quick-pick sample tickets from DB when available */}
            {!loading && complaints.length > 0 && (
              <div className="mt-6 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium text-[#A3ACA5]">Recent tickets:</span>
                {complaints.slice(0, 3).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setQuery(c.id)
                      setSubmittedQuery(c.id)
                    }}
                    className={cn(
                      'rounded-full border px-2.5 py-1 font-mono text-[11px] transition-colors',
                      matched?.id === c.id
                        ? 'border-[#D5F64A] bg-[#D5F64A]/15 text-[#D5F64A]'
                        : 'border-[#303C32] bg-[#19211C] text-[#A3ACA5] hover:text-[#F5F5ED]',
                    )}
                  >
                    {c.id}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-3xl border border-[#303C32] bg-[#19211C] p-6 shadow-[0_28px_70px_-24px_rgba(0,0,0,0.85)] sm:p-8">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  setSubmittedQuery(query)
                }}
                className="flex flex-col gap-3 sm:flex-row"
              >
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-[#A3ACA5]"
                    aria-hidden
                  />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Enter ticket ID (e.g. CR-2504) or keyword"
                    aria-label="Ticket ID or keyword"
                    className="h-12 w-full rounded-full border border-[#303C32] bg-[#111714] pr-4 pl-11 text-sm text-[#F5F5ED] placeholder:text-[#A3ACA5]/60 outline-none transition-colors focus:border-[#D5F64A]"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#D5F64A] px-6 text-xs font-bold text-[#111714] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A]"
                >
                  Track
                  <ArrowRight className="size-3.5" aria-hidden />
                </button>
              </form>

              <div className="mt-6">
                {loading ? (
                  <div className="flex items-center gap-3 rounded-2xl border border-[#303C32] bg-[#111714] p-6 text-sm text-[#A3ACA5]">
                    <Loader2 className="size-4 animate-spin text-[#D5F64A]" aria-hidden />
                    <span>Loading live campus tracker…</span>
                  </div>
                ) : loadError ? (
                  <div className="rounded-2xl border border-[#F87171]/40 bg-[#F87171]/10 p-5 text-xs text-[#F87171]">
                    {loadError}
                  </div>
                ) : !configured || complaints.length === 0 ? (
                  <div className="rounded-2xl border border-[#303C32] bg-[#111714] p-6 text-sm text-[#A3ACA5]">
                    <p className="font-semibold text-[#F5F5ED]">No public sample tickets available yet.</p>
                    <p className="mt-1 text-xs">
                      Sign in to your student portal to submit a campus report and follow its live status timeline.
                    </p>
                  </div>
                ) : !matched ? (
                  <div className="rounded-2xl border border-[#303C32] bg-[#111714] p-6 text-sm text-[#A3ACA5]">
                    No ticket matching <span className="font-mono text-[#F5F5ED]">{submittedQuery}</span> was found.
                  </div>
                ) : (
                  <div className="rounded-2xl border border-[#303C32] bg-[#111714] p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <span className="font-mono text-xs font-semibold text-[#D5F64A]">
                          Ticket #{matched.id}
                        </span>
                        <h3 className="mt-1 text-base font-bold text-[#F5F5ED] sm:text-lg">
                          {matched.title}
                        </h3>
                        <p className="mt-1 text-xs text-[#A3ACA5]">
                          {matched.location} · {matched.department} ({matched.owner})
                        </p>
                      </div>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold',
                          matched.status === 'resolved'
                            ? 'bg-[#65D98B]/15 text-[#65D98B]'
                            : 'bg-[#F2BA49]/15 text-[#F2BA49]',
                        )}
                      >
                        <span className="size-1.5 animate-pulse rounded-full bg-current" />
                        {TIMELINE_STAGES[currentIdx]?.label ?? matched.status}
                      </span>
                    </div>

                    {/* 5-Stage Progress Timeline */}
                    <div className="relative mt-8">
                      {/* Desktop Horizontal Bar */}
                      <div className="hidden sm:block">
                        <div className="relative mx-6 h-[2px] bg-[#303C32]">
                          <div
                            className="h-full bg-[#D5F64A] transition-all duration-700"
                            style={{ width: `${fillPercent}%` }}
                          />
                        </div>
                        <div className="-mt-[13px] grid grid-cols-5 gap-2 text-center">
                          {TIMELINE_STAGES.map((st, idx) => {
                            const done = idx < currentIdx
                            const active = idx === currentIdx
                            return (
                              <div key={st.key} className="flex flex-col items-center gap-2">
                                <span
                                  className={cn(
                                    'flex size-6 items-center justify-center rounded-full border text-[10px] font-bold transition-all',
                                    done
                                      ? 'border-[#D5F64A] bg-[#D5F64A] text-[#111714]'
                                      : active
                                        ? 'border-[#D5F64A] bg-[#19211C] text-[#D5F64A] ring-4 ring-[#D5F64A]/20'
                                        : 'border-[#303C32] bg-[#111714] text-[#A3ACA5]',
                                  )}
                                >
                                  {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : idx + 1}
                                </span>
                                <span
                                  className={cn(
                                    'text-[11px] font-medium',
                                    active || done ? 'text-[#F5F5ED]' : 'text-[#A3ACA5]',
                                  )}
                                >
                                  {st.label}
                                </span>
                              </div>
                            )
                          })}
                        </div>
                      </div>

                      {/* Mobile Vertical Timeline */}
                      <div className="flex flex-col gap-3 sm:hidden">
                        {TIMELINE_STAGES.map((st, idx) => {
                          const done = idx < currentIdx
                          const active = idx === currentIdx
                          return (
                            <div key={st.key} className="flex items-center gap-3">
                              <span
                                className={cn(
                                  'flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold',
                                  done
                                    ? 'border-[#D5F64A] bg-[#D5F64A] text-[#111714]'
                                    : active
                                      ? 'border-[#D5F64A] bg-[#19211C] text-[#D5F64A]'
                                      : 'border-[#303C32] bg-[#111714] text-[#A3ACA5]',
                                )}
                              >
                                {done ? <Check className="size-3" strokeWidth={3} aria-hidden /> : idx + 1}
                              </span>
                              <span
                                className={cn(
                                  'text-xs font-medium',
                                  active || done ? 'text-[#F5F5ED]' : 'text-[#A3ACA5]',
                                )}
                              >
                                {st.label}
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-[#303C32]/70 pt-4 text-xs text-[#A3ACA5]">
                      <span>Estimated SLA: {matched.estimatedResolutionText}</span>
                      <Link
                        href={`/student?ticket=${encodeURIComponent(matched.id)}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#D5F64A] hover:underline"
                      >
                        Open in student portal
                        <ArrowRight className="size-3" aria-hidden />
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 8: COMPACT ACCOUNTABILITY & ESCALATION */}
      <section
        id="accountability"
        ref={escalationRef}
        aria-labelledby="escalation-heading"
        className="border-t border-[#303C32]/60 bg-[#111714] py-20 sm:py-24"
      >
        <div className="mx-auto w-full max-w-[1380px] px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2
                id="escalation-heading"
                className="font-extrabold tracking-[-0.04em] text-[#F5F5ED]"
                style={{ fontSize: 'clamp(2.25rem, 4.8vw, 4rem)', lineHeight: 1 }}
              >
                Nothing gets lost.
              </h2>
              <p className="mt-3 max-w-lg text-sm text-[#A3ACA5]">
                Unresolved complaints automatically escalate at 24h, 48h, and 72h until verified closed by the student.
              </p>
            </div>
            <span className="font-mono text-xs text-[#D5F64A]">24h / 48h / 72h Escalation Policy</span>
          </div>

          <div className="relative mt-12">
            <div className="hidden h-[1.5px] w-full bg-[#303C32] lg:block">
              <div ref={escalationLineRef} className="h-full bg-[#D5F64A]" />
            </div>

            <div className="grid gap-4 pt-6 sm:grid-cols-2 lg:grid-cols-4">
              {ESCALATION_LADDER.map((item, idx) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.time}
                    ref={(el) => {
                      escalationStepRefs.current[idx] = el
                    }}
                    className="rounded-2xl border border-[#303C32] bg-[#19211C]/75 p-5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-[#D5F64A]">{item.time}</span>
                      <Icon className="size-4 text-[#A3ACA5]" aria-hidden />
                    </div>
                    <h3 className="mt-3 text-base font-bold text-[#F5F5ED]">{item.role}</h3>
                    <p className="mt-1 text-xs text-[#A3ACA5]">{item.label}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
