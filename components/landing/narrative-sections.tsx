'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  Check,
  Clock,
  ShieldAlert,
  UserCheck,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { LayeredCardStack, RevealBlock, TiltSurface } from '@/components/landing/scroll-primitives'

/* -------------------------------------------------------------------------- */
/* SECTION 2: CAMPUS PROBLEM (Layered Grievance Stack Centerpiece)            */
/* -------------------------------------------------------------------------- */

const problemCards = [
  {
    num: '01',
    title: 'Issues Get Ignored',
    metric: '68% unlogged',
    body: 'Verbal reports, scattered WhatsApp messages, and paper registers vanish before reaching maintenance teams.',
    diagram: (
      <svg viewBox="0 0 220 56" className="h-14 w-full" fill="none" aria-hidden>
        <rect x="2" y="10" width="66" height="10" rx="5" fill="#dfd6c6" />
        <rect x="2" y="26" width="52" height="10" rx="5" fill="#dfd6c6" />
        <rect x="2" y="42" width="60" height="10" rx="5" fill="#dfd6c6" />
        <path d="M80 28 H134" stroke="#b5683a" strokeWidth="1.5" strokeDasharray="3 3" />
        <rect x="142" y="12" width="76" height="32" rx="8" stroke="#dfd6c6" strokeDasharray="4 3" />
        <text x="180" y="32" textAnchor="middle" fill="#8b95a1" fontSize="10" fontFamily="monospace">
          0 Replies
        </text>
      </svg>
    ),
  },
  {
    num: '02',
    title: 'Students Lose Trust',
    metric: 'Zero visibility',
    body: 'Once submitted, students receive no confirmation, no status updates, and no proof a repair was scheduled.',
    diagram: (
      <svg viewBox="0 0 220 56" className="h-14 w-full" fill="none" aria-hidden>
        <circle cx="20" cy="28" r="8" fill="#132638" />
        <path d="M28 28 H82" stroke="#132638" strokeWidth="1.5" />
        <circle cx="92" cy="28" r="8" stroke="#dfd6c6" strokeWidth="1.5" strokeDasharray="2 2" />
        <path d="M102 28 H148" stroke="#dfd6c6" strokeWidth="1.5" strokeDasharray="3 3" />
        <circle cx="158" cy="28" r="8" stroke="#dfd6c6" strokeWidth="1.5" strokeDasharray="2 2" />
        <text x="20" y="50" textAnchor="middle" fill="#132638" fontSize="9">
          Sent
        </text>
        <text x="125" y="50" textAnchor="middle" fill="#8b95a1" fontSize="9">
          Silence...
        </text>
      </svg>
    ),
  },
  {
    num: '03',
    title: 'No Ownership',
    metric: 'Unowned handoffs',
    body: 'Complaints bounce between Hostel, Electrical, Plumbing, and Admin offices with no accountable person named.',
    diagram: (
      <svg viewBox="0 0 220 56" className="h-14 w-full" fill="none" aria-hidden>
        <rect x="6" y="16" width="54" height="24" rx="6" fill="#efe8da" />
        <text x="33" y="31" textAnchor="middle" fill="#132638" fontSize="9" fontWeight="600">
          Hostel
        </text>
        <path d="M64 24 C84 12, 92 12, 108 24" stroke="#b5683a" strokeWidth="1.4" />
        <rect x="112" y="16" width="54" height="24" rx="6" fill="#efe8da" />
        <text x="139" y="31" textAnchor="middle" fill="#132638" fontSize="9" fontWeight="600">
          Estate
        </text>
        <path d="M108 34 C92 44, 84 44, 64 34" stroke="#b83227" strokeWidth="1.4" strokeDasharray="2 2" />
        <text x="192" y="31" textAnchor="middle" fill="#b83227" fontSize="9" fontFamily="monospace">
          Loop
        </text>
      </svg>
    ),
  },
  {
    num: '04',
    title: 'Delayed Resolutions',
    metric: '72h+ drift',
    body: 'Without SLA clocks or automatic escalations, urgent electrical hazards and water leaks wait days for action.',
    diagram: (
      <svg viewBox="0 0 220 56" className="h-14 w-full" fill="none" aria-hidden>
        <rect x="6" y="22" width="208" height="10" rx="5" fill="#efe8da" />
        <rect x="6" y="22" width="174" height="10" rx="5" fill="#b83227" fillOpacity="0.82" />
        <text x="48" y="15" fill="#586573" fontSize="9" fontFamily="monospace">
          24h
        </text>
        <text x="108" y="15" fill="#586573" fontSize="9" fontFamily="monospace">
          48h
        </text>
        <text x="172" y="15" fill="#b83227" fontSize="9" fontWeight="700" fontFamily="monospace">
          72h+ OVERDUE
        </text>
      </svg>
    ),
  },
]

export function CampusProblemSection() {
  return (
    <section id="problem" aria-labelledby="problem-heading" className="border-t border-border/60 py-24 sm:py-32">
      <div className="mx-auto grid w-full max-w-6xl items-start gap-14 px-6 lg:grid-cols-12">
        {/* Left Sticky Narrative + Physical Layered Visual Centerpiece */}
        <div className="flex flex-col gap-8 lg:sticky lg:top-24 lg:col-span-5">
          <RevealBlock>
            <div className="flex items-center gap-3">
              <span aria-hidden className="h-0.5 w-8 bg-copper" />
              <span className="text-[11px] font-semibold tracking-[0.18em] text-copper uppercase">
                02 — The Campus Problem
              </span>
            </div>
            <h2
              id="problem-heading"
              className="mt-4 font-serif text-4xl font-semibold tracking-tight text-balance sm:text-[2.75rem] sm:leading-[1.12]"
            >
              When accountability has no owner, campus issues quietly vanish.
            </h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground">
              Students see broken infrastructure every day, yet legacy grievance processes break down between verbal
              reporting and repair.
            </p>
          </RevealBlock>

          {/* Visual Centerpiece: 3D Stepped Fragmented Register Stack */}
          <RevealBlock delayMs={120}>
            <TiltSurface intensity={6}>
              <div className="relative pt-4 pb-6 pr-3">
                {/* Back Skewed Paper Layer */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute top-0 right-0 left-6 h-48 -rotate-2 rounded-2xl border border-border bg-surface p-5 shadow-[0_14px_28px_-14px_rgba(19,38,56,0.16)]"
                >
                  <p className="font-mono text-[10px] text-muted-foreground uppercase">Paper Register · Page 42</p>
                </div>
                {/* Mid Skewed Slip Layer */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute top-3 right-2 left-3 h-48 rotate-1 rounded-2xl border border-border bg-[#fbf8f2] p-5 shadow-[0_14px_30px_-14px_rgba(19,38,56,0.14)]"
                />
                {/* Front Solid Card */}
                <div className="relative rounded-2xl border border-border bg-card p-6 shadow-[0_24px_48px_-16px_rgba(19,38,56,0.18)]">
                  <div className="flex items-center justify-between border-b border-border/60 pb-3">
                    <span className="font-mono text-[11px] font-semibold text-danger">UNTRACKED GRIEVANCE</span>
                    <span className="rounded-full bg-danger-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold text-danger">
                      74h Idle
                    </span>
                  </div>
                  <p className="mt-3 font-serif text-lg font-semibold text-foreground">
                    &ldquo;Hostel C socket sparking since Tuesday...&rdquo;
                  </p>
                  <div className="mt-4 flex flex-col gap-2 text-xs text-muted-foreground">
                    <div className="flex items-center justify-between rounded-lg bg-surface/70 px-3 py-2">
                      <span>Assigned Owner</span>
                      <span className="font-mono font-semibold text-danger">None</span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-surface/70 px-3 py-2">
                      <span>Department Handoffs</span>
                      <span className="font-mono font-semibold text-foreground">3× Bounced</span>
                    </div>
                  </div>
                </div>
              </div>
            </TiltSurface>
          </RevealBlock>
        </div>

        {/* Right 4 Infographic Breakdown Cards */}
        <div className="flex flex-col gap-6 lg:col-span-7">
          {problemCards.map((card, idx) => (
            <RevealBlock key={card.num} delayMs={idx * 90}>
              <TiltSurface intensity={3}>
                <article className="grid items-center gap-6 rounded-2xl border border-border/75 bg-card p-7 shadow-[0_12px_32px_-12px_rgba(19,38,56,0.08)] transition-shadow hover:shadow-[0_22px_45px_-14px_rgba(19,38,56,0.14)] sm:grid-cols-12">
                  <div className="flex flex-col gap-2 sm:col-span-7">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-semibold text-copper">{card.num}</span>
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                        {card.metric}
                      </span>
                    </div>
                    <h3 className="font-serif text-2xl font-semibold tracking-tight">{card.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{card.body}</p>
                  </div>
                  <div className="rounded-xl border border-border/50 bg-background p-3 sm:col-span-5">{card.diagram}</div>
                </article>
              </TiltSurface>
            </RevealBlock>
          ))}
        </div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* SECTION 3: HOW RESOLVEX WORKS (3D Stacked Case-Study Artifact Centerpiece) */
/* -------------------------------------------------------------------------- */

const workflowSteps = [
  {
    id: 0,
    num: '01',
    title: 'Student Complaint',
    subtitle: 'Text, photo evidence, location picker, or Hindi/English voice.',
    previewTag: 'INPUT CAPTURED',
    previewTitle: 'Sparks from wall socket near Bed 3 · Hostel Block C',
    previewMeta: 'Language: English / Hindi supported · Photo attached',
    owner: 'Intake Queue',
    sla: 'Awaiting Triage',
  },
  {
    id: 1,
    num: '02',
    title: 'AI Analysis',
    subtitle: 'Reads bilingual descriptions and extracts safety & infrastructure signals.',
    previewTag: 'SIGNAL EXTRACTION',
    previewTitle: 'Detected: Electrical Hazard / Sparking + Burning Odor',
    previewMeta: 'Confidence: 96% · 14 similar historical patterns checked',
    owner: 'Resolvex Campus Intelligence Engine',
    sla: '< 1s Analysis',
  },
  {
    id: 2,
    num: '03',
    title: 'Priority Detection',
    subtitle: 'Classifies urgency into Critical, High, Medium, or Low with SLA targets.',
    previewTag: 'URGENCY SCORED',
    previewTitle: 'CRITICAL Priority · 4-Hour Emergency SLA Assigned',
    previewMeta: 'Safety risk flagged · Immediate supervisor alert triggered',
    owner: 'Priority Scorer',
    sla: '4h Emergency SLA',
  },
  {
    id: 3,
    num: '04',
    title: 'Smart Routing',
    subtitle: 'Assigns the ticket directly to the right department and operational team.',
    previewTag: 'NAMED OWNER',
    previewTitle: 'Routed to Electrical · Owner: Electrical Department',
    previewMeta: 'Zero manual inbox forwarding · Instant SLA timer active',
    owner: 'Electrical Department',
    sla: 'Electrical Dept',
  },
  {
    id: 4,
    num: '05',
    title: 'Resolution',
    subtitle: 'Department team follows ResolveX safety checklist and repairs on site.',
    previewTag: 'IN PROGRESS',
    previewTitle: 'Circuit isolated · Switchboard inspected & load-tested',
    previewMeta: 'Live status notifications pushed to student timeline',
    owner: 'Electrical Department',
    sla: 'Repair Active',
  },
  {
    id: 5,
    num: '06',
    title: 'Verification',
    subtitle: 'Student inspects the fix and confirms solved — or reopens immediately.',
    previewTag: 'STUDENT SIGN-OFF',
    previewTitle: 'Student confirms resolution & submits service rating',
    previewMeta: 'Tickets cannot silently close without student verification',
    owner: 'Reporting Student',
    sla: 'Verified Fix',
  },
  {
    id: 6,
    num: '07',
    title: 'Closure',
    subtitle: 'Metrics, resolution speed, and satisfaction score lock into Campus Analytics.',
    previewTag: 'VERIFIED CLOSURE',
    previewTitle: 'Ticket Verified Closed · SLA Compliance Recorded',
    previewMeta: 'Stored permanently in Supabase accountability ledger',
    owner: 'Closed & Audited',
    sla: 'Audit Complete',
  },
]

export function HowResolvexWorksSection() {
  const [activeStep, setActiveStep] = useState(0)
  const stepRefs = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => {
    const observers: IntersectionObserver[] = []
    stepRefs.current.forEach((el, idx) => {
      if (!el) return
      const obs = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              setActiveStep(idx)
            }
          }
        },
        { rootMargin: '-38% 0px -42% 0px', threshold: 0.1 },
      )
      obs.observe(el)
      observers.push(obs)
    })
    return () => observers.forEach((o) => o.disconnect())
  }, [])

  const current = workflowSteps[activeStep] ?? workflowSteps[0]

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-heading"
      className="border-t border-border/60 bg-surface/40 py-24 sm:py-32"
    >
      <div className="mx-auto w-full max-w-6xl px-6">
        <RevealBlock>
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <span aria-hidden className="h-0.5 w-8 bg-copper" />
              <span className="text-[11px] font-semibold tracking-[0.18em] text-copper uppercase">
                03 — How Resolvex Works
              </span>
            </div>
            <h2 id="how-heading" className="max-w-2xl font-serif text-4xl font-semibold tracking-tight sm:text-[2.75rem]">
              Seven deliberate stages from report to verified closure.
            </h2>
          </div>
        </RevealBlock>

        <div className="mt-14 grid items-start gap-12 lg:grid-cols-12">
          {/* Left Scroll-Animated 7-Step Spine */}
          <div className="relative flex flex-col gap-3 lg:col-span-6">
            {workflowSteps.map((step, idx) => {
              const isActive = idx === activeStep
              const isPast = idx < activeStep
              return (
                <div key={step.num} className="relative flex flex-col items-stretch">
                  <button
                    ref={(el) => {
                      stepRefs.current[idx] = el
                    }}
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    className={cn(
                      'group flex items-start gap-5 rounded-2xl border px-6 py-5 text-left transition-all duration-300',
                      isActive
                        ? 'border-primary/40 bg-card shadow-[0_18px_38px_-14px_rgba(19,38,56,0.14)]'
                        : isPast
                          ? 'border-border/65 bg-card/85 opacity-85'
                          : 'border-transparent bg-transparent opacity-60 hover:bg-card hover:opacity-95',
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold transition-colors',
                        isActive
                          ? 'bg-primary text-primary-foreground'
                          : isPast
                            ? 'bg-copper text-white'
                            : 'bg-surface text-muted-foreground',
                      )}
                    >
                      {isPast ? <Check className="size-3.5" aria-hidden /> : step.num}
                    </span>
                    <div className="flex flex-col gap-1">
                      <span className="font-serif text-xl font-semibold tracking-tight text-foreground">
                        {step.title}
                      </span>
                      <span className="text-sm leading-relaxed text-muted-foreground">{step.subtitle}</span>
                    </div>
                  </button>

                  {idx < workflowSteps.length - 1 && (
                    <div className="ml-10 flex h-5 items-center">
                      <ArrowDown
                        className={cn(
                          'size-3.5 transition-colors',
                          idx < activeStep ? 'text-copper' : 'text-border',
                        )}
                        aria-hidden
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Right Sticky Visual Centerpiece: 3D Layered Case File Stack */}
          <div className="lg:sticky lg:top-28 lg:col-span-6">
            <TiltSurface intensity={5}>
              <LayeredCardStack>
                <div className="rounded-3xl border border-border bg-card p-8 shadow-[0_26px_60px_-18px_rgba(19,38,56,0.18)] sm:p-10">
                  <div className="flex items-center justify-between border-b border-border/60 pb-5">
                    <span className="font-mono text-xs font-semibold text-copper">
                      STAGE {current.num} / 07
                    </span>
                    <span className="rounded-full border border-border/70 bg-surface px-3 py-1 font-mono text-[11px] font-semibold text-foreground">
                      {current.previewTag}
                    </span>
                  </div>

                  <div className="mt-7 flex flex-col gap-3">
                    <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                      {current.title}
                    </p>
                    <h3 className="font-serif text-2xl font-semibold leading-snug text-foreground sm:text-3xl">
                      {current.previewTitle}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{current.previewMeta}</p>
                  </div>

                  {/* Elevated Inner Telemetry Sub-Card */}
                  <dl className="mt-7 grid grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-background p-4 shadow-[0_6px_16px_-8px_rgba(19,38,56,0.1)]">
                    <div>
                      <dt className="text-[11px] text-muted-foreground uppercase">Active Handler</dt>
                      <dd className="mt-1 text-sm font-semibold text-foreground">{current.owner}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-muted-foreground uppercase">Stage Status</dt>
                      <dd className="mt-1 font-mono text-sm font-semibold text-copper">{current.sla}</dd>
                    </div>
                  </dl>

                  {/* 7-Dot Progression Meter */}
                  <div className="mt-8 border-t border-border/50 pt-6">
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>Complaint Lifecycle Progress</span>
                      <span className="font-mono font-semibold text-foreground">
                        {Math.round(((activeStep + 1) / workflowSteps.length) * 100)}%
                      </span>
                    </div>
                    <div className="mt-2.5 grid grid-cols-7 gap-1.5">
                      {workflowSteps.map((s, idx) => (
                        <button
                          key={s.num}
                          type="button"
                          aria-label={`Jump to step ${s.title}`}
                          onClick={() => setActiveStep(idx)}
                          className={cn(
                            'h-1.5 rounded-full transition-all duration-300',
                            idx <= activeStep ? 'bg-copper' : 'bg-surface',
                          )}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </LayeredCardStack>
            </TiltSurface>
          </div>
        </div>
      </div>
    </section>
  )
}

import { AiResolutionEngineShowcase } from '@/components/ai-decision-engine'

export { AiResolutionEngineShowcase as LiveAiEngineSection }

/* -------------------------------------------------------------------------- */
/* SECTION 5: CAMPUS ACCOUNTABILITY SYSTEM (3D Stepped Process Centerpiece)   */
/* -------------------------------------------------------------------------- */

const escalationMilestones = [
  {
    time: '0h',
    role: 'Assigned Staff',
    dept: 'Department Officer',
    detail: 'Named owner accepts ticket, receives AI safety checklist, and posts live status updates.',
    stepOffset: 'lg:translate-y-0',
  },
  {
    time: '24h',
    role: 'Department Head',
    dept: 'Tier 1 Escalation',
    detail: 'Triggered automatically if unresolved at 24h; Department Head intervenes with team reallocation.',
    stepOffset: 'lg:-translate-y-2',
  },
  {
    time: '48h',
    role: 'Administrative Officer',
    dept: 'Tier 2 Escalation',
    detail: 'Cross-department administrative alert raised for overdue or multi-block campus faults.',
    stepOffset: 'lg:-translate-y-4',
  },
  {
    time: '72h',
    role: 'Principal Office',
    dept: 'Tier 3 Executive Hold',
    detail: 'Escalated directly to the Principal accountability board until verified resolved by the student.',
    stepOffset: 'lg:-translate-y-6',
  },
]

export function AccountabilitySystemSection() {
  const [selectedMilestone, setSelectedMilestone] = useState(1)
  const active = escalationMilestones[selectedMilestone]

  return (
    <section
      id="about"
      aria-labelledby="accountability-heading"
      className="border-t border-border/60 bg-sidebar py-24 text-sidebar-foreground sm:py-32"
    >
      <div className="mx-auto w-full max-w-6xl px-6">
        <RevealBlock>
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <span aria-hidden className="h-0.5 w-8 bg-[#d4895c]" />
                <span className="text-[11px] font-semibold tracking-[0.18em] text-[#d4895c] uppercase">
                  05 — Campus Accountability System
                </span>
              </div>
              <h2 id="accountability-heading" className="max-w-2xl font-serif text-4xl font-semibold tracking-tight text-white sm:text-[2.75rem]">
                Ownership, escalation, and verified transparency by architecture.
              </h2>
            </div>

            <p className="max-w-md text-sm leading-relaxed text-sidebar-foreground/75">
              Every grievance leaves a permanent audit trail in Supabase PostgreSQL — binding each complaint to a real
              owner, a time-bound escalation clock, and student sign-off.
            </p>
          </div>
        </RevealBlock>

        {/* Visual Centerpiece: 3D Stepped Escalation Architecture (Solid Layered Plates) */}
        <RevealBlock delayMs={120}>
          <div className="relative mt-16">
            {/* Underlying Solid Architectural Plate */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 translate-x-3 translate-y-3 rounded-3xl border border-[#2c4a66] bg-[#0e1d2b]"
            />

            <div className="relative rounded-3xl border border-sidebar-border bg-[#172e44] p-7 shadow-[0_28px_70px_-20px_rgba(0,0,0,0.45)] sm:p-10">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-sidebar-border pb-6">
                <p className="font-mono text-xs tracking-wider text-[#d4895c] uppercase">
                  Stepped 24h / 48h / 72h Escalation Architecture
                </p>
                <span className="rounded-full border border-sidebar-border bg-sidebar px-3.5 py-1 font-mono text-[11px] text-sidebar-foreground/80">
                  Interactive Escalation Ladder
                </span>
              </div>

              {/* 4 Stepped Elevated Cards with Hover Tilt */}
              <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {escalationMilestones.map((m, idx) => {
                  const isSelected = idx === selectedMilestone
                  return (
                    <TiltSurface key={m.time} intensity={6} className={m.stepOffset}>
                      <button
                        type="button"
                        onClick={() => setSelectedMilestone(idx)}
                        className={cn(
                          'relative flex h-full w-full flex-col gap-2.5 rounded-2xl border p-5 text-left transition-all',
                          isSelected
                            ? 'border-[#d4895c] bg-sidebar-accent shadow-[0_18px_36px_-12px_rgba(0,0,0,0.45)]'
                            : 'border-sidebar-border bg-sidebar shadow-[0_10px_22px_-10px_rgba(0,0,0,0.3)] hover:border-[#d4895c]/60',
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={cn(
                              'rounded-lg px-2.5 py-1 font-mono text-xs font-bold',
                              isSelected ? 'bg-[#b5683a] text-white' : 'bg-[#223d57] text-sidebar-foreground',
                            )}
                          >
                            {m.time}
                          </span>
                          <span className="font-mono text-[10px] text-sidebar-foreground/55">TIER 0{idx}</span>
                        </div>
                        <span className="mt-1 font-serif text-xl font-semibold text-white">{m.role}</span>
                        <span className="text-xs text-sidebar-foreground/70">{m.dept}</span>
                      </button>
                    </TiltSurface>
                  )
                })}
              </div>

              {/* Elevated Solid Policy Detail Plaque */}
              <div className="mt-6 rounded-2xl border border-sidebar-border bg-sidebar px-6 py-5 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.4)]">
                <p className="text-xs font-semibold tracking-wider text-[#d4895c] uppercase">
                  {active.time} Policy · {active.role}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-sidebar-foreground/90">{active.detail}</p>
              </div>

              {/* 3 Core Accountability Pillars */}
              <div className="mt-10 grid gap-6 border-t border-sidebar-border pt-10 md:grid-cols-3">
                <div className="flex flex-col gap-2.5 rounded-2xl border border-sidebar-border/80 bg-sidebar p-5 shadow-[0_10px_24px_-12px_rgba(0,0,0,0.35)]">
                  <UserCheck className="size-5 text-[#d4895c]" aria-hidden />
                  <h3 className="font-serif text-xl font-semibold text-white">Complaint Ownership</h3>
                  <p className="text-sm leading-relaxed text-sidebar-foreground/75">
                    No generic queues. Every complaint locks to one accountable department and named technician until resolved.
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 rounded-2xl border border-sidebar-border/80 bg-sidebar p-5 shadow-[0_10px_24px_-12px_rgba(0,0,0,0.35)]">
                  <Clock className="size-5 text-[#d4895c]" aria-hidden />
                  <h3 className="font-serif text-xl font-semibold text-white">Automatic Escalation</h3>
                  <p className="text-sm leading-relaxed text-sidebar-foreground/75">
                    SLA timers run continuously across 24h, 48h, and 72h tiers so overdue hazards surface straight to leadership.
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 rounded-2xl border border-sidebar-border/80 bg-sidebar p-5 shadow-[0_10px_24px_-12px_rgba(0,0,0,0.35)]">
                  <ShieldAlert className="size-5 text-[#d4895c]" aria-hidden />
                  <h3 className="font-serif text-xl font-semibold text-white">Verified Transparency</h3>
                  <p className="text-sm leading-relaxed text-sidebar-foreground/75">
                    Students verify every fix, submit service ratings, or reopen unresolved tickets with full audit history.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </RevealBlock>
      </div>
    </section>
  )
}
