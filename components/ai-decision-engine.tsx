'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Check, Clock, Play, ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PriorityLabel } from '@/components/cas-ui'
import { LayeredCardStack, RevealBlock, TiltSurface } from '@/components/landing/scroll-primitives'
import type { TriageAnalysis } from '@/lib/types'

export const sampleAiComplaints = [
  {
    shortLabel: 'Electrical Sparks · Block C',
    text: 'Sparks coming from socket near Hostel Block C Room 214',
    location: 'Hostel Block C · Room 214',
  },
  {
    shortLabel: 'Wi-Fi Outage · Library',
    text: 'Wi-Fi outage in Central Library Floor 2',
    location: 'Central Library · Floor 2',
  },
  {
    shortLabel: 'Water Leakage · Block A',
    text: 'Water leakage near Academic Block A',
    location: 'Academic Block A · Ground Floor',
  },
  {
    shortLabel: 'Broken CCTV · Main Gate',
    text: 'Broken CCTV camera at Main Gate',
    location: 'Main Gate & Parking',
  },
]

const priorityRiskLabels = {
  critical: 'Critical Risk Identified',
  high: 'High Urgency Identified',
  medium: 'Medium Priority Assigned',
  low: 'Routine Request Classified',
} as const

export function AiAnalysisPipeline({
  completedSteps,
  running,
  result,
  compact = false,
}: {
  completedSteps: number // 0..5
  running: boolean
  result: TriageAnalysis | null
  compact?: boolean
}) {
  const steps = [
    {
      num: '01',
      title: 'Analyzing Complaint Content',
      doneText: 'Complete',
    },
    {
      num: '02',
      title: 'Detecting Department',
      doneText: result ? `${result.department} Department Detected` : 'Department Identified',
    },
    {
      num: '03',
      title: 'Calculating Priority',
      doneText: result ? priorityRiskLabels[result.priority] : 'Urgency Scored',
    },
    {
      num: '04',
      title: 'Estimating Resolution Time',
      doneText: result ? `ETA Generated (${result.estimatedResolutionText.split('(')[0].trim()})` : 'ETA Generated',
    },
    {
      num: '05',
      title: 'Searching Similar Cases',
      doneText: result ? `${result.similarReportsCount ?? 0} Related Incidents Found` : 'Historical Patterns Checked',
    },
  ]

  const progressPct = Math.min(100, Math.round((completedSteps / 5) * 100))

  return (
    <div className="flex flex-col gap-4">
      {/* Progress Line */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
          <span className="font-mono uppercase tracking-wider">
            {running ? 'Decision Engine Running…' : completedSteps === 5 ? 'Decision Pipeline Complete' : 'Ready to Analyze'}
          </span>
          <span className="font-mono font-semibold text-foreground">{progressPct}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
          <div
            className="h-full rounded-full bg-copper transition-all duration-300 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* 5 Sequential Steps */}
      <ol className={cn('flex flex-col', compact ? 'gap-2' : 'gap-2.5')}>
        {steps.map((s, idx) => {
          const stepNumber = idx + 1
          const done = completedSteps >= stepNumber
          const active = running && completedSteps === idx
          return (
            <li
              key={s.num}
              className={cn(
                'flex items-center justify-between gap-3 rounded-xl border px-4 transition-all duration-300',
                compact ? 'py-2.5' : 'py-3',
                done
                  ? 'border-border bg-card shadow-[0_4px_14px_-8px_rgba(19,38,56,0.12)]'
                  : active
                    ? 'border-copper/60 bg-accent-soft/45'
                    : 'border-border/40 bg-surface/35 opacity-60',
              )}
            >
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    'flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold transition-colors',
                    done
                      ? 'bg-primary text-primary-foreground'
                      : active
                        ? 'bg-copper text-white'
                        : 'bg-surface text-muted-foreground',
                  )}
                >
                  {done ? <Check className="size-3.5" aria-hidden /> : s.num}
                </span>
                <span className="text-xs font-semibold text-foreground sm:text-sm">{s.title}</span>
              </div>

              <span
                className={cn(
                  'text-right font-mono text-[11px] transition-opacity duration-300',
                  done ? 'font-semibold text-success opacity-100' : active ? 'text-copper opacity-100' : 'opacity-0',
                )}
              >
                {done ? `✓ ${s.doneText}` : active ? 'Processing…' : ''}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export function AiResolutionEngineShowcase() {
  const sectionRef = useRef<HTMLElement>(null)
  const hasAutoPlayedRef = useRef(false)
  const runIdRef = useRef(0)

  const [complaintText, setComplaintText] = useState(sampleAiComplaints[0].text)
  const [locationText, setLocationText] = useState(sampleAiComplaints[0].location)
  const [completedSteps, setCompletedSteps] = useState(0)
  const [running, setRunning] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const [result, setResult] = useState<(TriageAnalysis & { engine?: string }) | null>(null)

  const runWorkflow = useCallback(async (textToAnalyze: string, locToAnalyze: string) => {
    const cleanText = textToAnalyze.trim()
    if (cleanText.length < 3) return
    const currentRun = ++runIdRef.current

    setRunning(true)
    setApiError(null)
    setCompletedSteps(0)

    let requestError: string | null = null
    const apiPromise = fetch('/api/triage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: cleanText,
        location: locToAnalyze.trim() || 'Campus',
        details: cleanText,
      }),
    })
      .then(async (r) => {
        const json = await r.json().catch(() => ({}))
        if (!r.ok) {
          requestError = json.error ?? `Resolvex Intelligence API error (${r.status})`
          return null
        }
        return json
      })
      .catch((err) => {
        requestError = err instanceof Error ? err.message : 'Unable to reach Resolvex Campus Intelligence Engine.'
        return null
      })

    // Step 1
    await new Promise((r) => setTimeout(r, 240))
    if (runIdRef.current !== currentRun) return
    setCompletedSteps(1)

    // Wait for API while advancing steps smoothly
    const [apiData] = await Promise.all([apiPromise, new Promise((r) => setTimeout(r, 260))])
    if (runIdRef.current !== currentRun) return
    if (requestError) {
      setApiError(requestError)
      setResult(null)
      setRunning(false)
      return
    }
    if (apiData) setResult(apiData)
    setCompletedSteps(2)

    for (let step = 3; step <= 5; step++) {
      await new Promise((r) => setTimeout(r, 260))
      if (runIdRef.current !== currentRun) return
      setCompletedSteps(step)
    }

    setRunning(false)
  }, [])

  // Trigger sequential scroll animation automatically when entering viewport
  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !hasAutoPlayedRef.current) {
            hasAutoPlayedRef.current = true
            runWorkflow(sampleAiComplaints[0].text, sampleAiComplaints[0].location)
            observer.unobserve(entry.target)
          }
        }
      },
      { threshold: 0.2 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [runWorkflow])

  const showCards = completedSteps >= 5 && result

  return (
    <section
      ref={sectionRef}
      id="features"
      aria-labelledby="ai-engine-heading"
      className="border-t border-border/60 py-24 sm:py-32"
    >
      <div className="mx-auto w-full max-w-6xl px-6">
        <RevealBlock>
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <span aria-hidden className="h-0.5 w-8 bg-copper" />
                <span className="text-[11px] font-semibold tracking-[0.18em] text-copper uppercase">
                  04 — AI Decision Engine
                </span>
              </div>
              <h2
                id="ai-engine-heading"
                className="font-serif text-4xl font-semibold tracking-tight sm:text-[2.75rem]"
              >
                AI Resolution Engine
              </h2>
              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Turning campus complaints into actionable resolution plans.
              </p>
            </div>

            <Link
              href="/student?new=1"
              className="inline-flex h-10 w-fit items-center gap-2 rounded-xl border border-border bg-card px-4 text-xs font-semibold text-foreground shadow-card transition-colors hover:border-copper"
            >
              Submit Real Complaint
              <ArrowRight className="size-3.5 text-copper" aria-hidden />
            </Link>
          </div>
        </RevealBlock>

        {/* Interactive Decision Studio */}
        <RevealBlock delayMs={100}>
          <div className="mt-12 grid items-start gap-8 lg:grid-cols-12">
            {/* LEFT: Complaint Composer + Live 5-Step Pipeline */}
            <div className="flex flex-col gap-6 rounded-3xl border border-border bg-[#fbf8f2] p-7 shadow-[0_14px_34px_-16px_rgba(19,38,56,0.12)] lg:col-span-6 sm:p-9">
              <div className="flex flex-col gap-3">
                <span className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                  Sample Campus Incidents
                </span>
                <div className="flex flex-wrap gap-2">
                  {sampleAiComplaints.map((ex) => (
                    <button
                      key={ex.text}
                      type="button"
                      onClick={() => {
                        setComplaintText(ex.text)
                        setLocationText(ex.location)
                        runWorkflow(ex.text, ex.location)
                      }}
                      className={cn(
                        'rounded-full border px-3 py-1.5 text-xs font-medium transition-all',
                        complaintText === ex.text
                          ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                          : 'border-border bg-card text-muted-foreground hover:border-copper/60 hover:text-foreground',
                      )}
                    >
                      {ex.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <label htmlFor="ai-demo-text" className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Complaint Description
                </label>
                <textarea
                  id="ai-demo-text"
                  rows={3}
                  value={complaintText}
                  onChange={(e) => setComplaintText(e.target.value)}
                  placeholder="Type any complaint in English or Hindi..."
                  className="w-full resize-none rounded-2xl border border-border bg-card p-4 text-sm leading-relaxed outline-none focus:border-primary"
                />

                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    value={locationText}
                    onChange={(e) => setLocationText(e.target.value)}
                    aria-label="Campus location"
                    placeholder="Location (e.g. Hostel Block C · Room 214)"
                    className="h-11 flex-1 rounded-xl border border-border bg-card px-4 text-sm outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    disabled={running || complaintText.trim().length < 3}
                    onClick={() => runWorkflow(complaintText, locationText)}
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-60"
                  >
                    <Play className="size-3.5" aria-hidden />
                    {running ? 'Running Analysis…' : 'Run Analysis'}
                  </button>
                </div>
              </div>

              <div className="border-t border-border/60 pt-5">
                <AiAnalysisPipeline completedSteps={completedSteps} running={running} result={result} />
              </div>
            </div>

            {/* RIGHT VISUAL CENTERPIECE: Layered 3D Decision Output + AI Insights */}
            <div className="lg:col-span-6">
              <TiltSurface intensity={4}>
                <LayeredCardStack>
                  <div className="rounded-3xl border border-border bg-card p-7 shadow-[0_26px_60px_-18px_rgba(19,38,56,0.18)] sm:p-9">
                    <div className="flex items-center justify-between border-b border-border/60 pb-4">
                      <div className="flex items-center gap-2.5">
                        <span aria-hidden className="h-0.5 w-5 bg-copper" />
                        <span className="text-[11px] font-semibold tracking-[0.16em] text-copper uppercase">
                          Decision Engine Output
                        </span>
                      </div>
                      {showCards && (
                        <span className="rounded-full bg-surface px-3 py-1 font-mono text-[11px] font-semibold text-foreground">
                          {result.detectedLanguage}
                        </span>
                      )}
                    </div>

                    {apiError ? (
                      <div className="flex min-h-[420px] flex-col justify-center gap-3 py-10 text-left">
                        <div className="rounded-2xl bg-danger-soft/80 p-5 text-xs leading-relaxed text-danger">
                          <p className="font-semibold uppercase tracking-wider">Resolvex Intelligence Notice</p>
                          <p className="mt-2 font-mono break-words">{apiError}</p>
                        </div>
                      </div>
                    ) : !showCards ? (
                      <div className="flex min-h-[420px] flex-col justify-center gap-4 py-10 text-center">
                        <p className="font-serif text-xl font-semibold text-foreground">
                          {running ? 'Processing decision signals…' : 'Press Run Analysis to inspect the decision breakdown.'}
                        </p>
                        <p className="mx-auto max-w-sm text-xs leading-relaxed text-muted-foreground">
                          Classification, urgency risk, owning department, SLA window, and similar incident patterns
                          appear sequentially once the pipeline completes.
                        </p>
                      </div>
                    ) : (
                      <div className="mt-6 flex flex-col gap-6">
                        {/* 7 Structured Decision Cards */}
                        <dl className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
                          <div className="rounded-2xl border border-border/75 bg-background p-4 shadow-[0_6px_16px_-10px_rgba(19,38,56,0.1)]">
                            <dt className="text-[11px] text-muted-foreground uppercase">Category</dt>
                            <dd className="mt-1 font-serif text-base font-semibold text-foreground">{result.category}</dd>
                          </div>

                          <div className="rounded-2xl border border-border/75 bg-background p-4 shadow-[0_6px_16px_-10px_rgba(19,38,56,0.1)]">
                            <dt className="text-[11px] text-muted-foreground uppercase">Priority</dt>
                            <dd className="mt-1.5">
                              <PriorityLabel priority={result.priority} pill />
                            </dd>
                          </div>

                          <div className="rounded-2xl border border-border/75 bg-background p-4 shadow-[0_6px_16px_-10px_rgba(19,38,56,0.1)]">
                            <dt className="text-[11px] text-muted-foreground uppercase">Department</dt>
                            <dd className="mt-1 font-serif text-base font-semibold text-foreground">
                              {result.displayDepartment ?? result.department}
                            </dd>
                          </div>

                          <div className="rounded-2xl border border-border/75 bg-background p-4 shadow-[0_6px_16px_-10px_rgba(19,38,56,0.1)]">
                            <dt className="text-[11px] text-muted-foreground uppercase">Estimated Resolution</dt>
                            <dd className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-copper">
                              <Clock className="size-3.5" aria-hidden />
                              {result.estimatedResolutionText.split('(')[0].trim()}
                            </dd>
                          </div>

                          <div className="rounded-2xl border border-border/75 bg-background p-4 shadow-[0_6px_16px_-10px_rgba(19,38,56,0.1)]">
                            <dt className="text-[11px] text-muted-foreground uppercase">Escalation Level</dt>
                            <dd className="mt-1 text-xs font-semibold text-foreground">
                              {result.escalationLevel ?? (result.isEmergency ? 'Immediate' : `${result.slaHours}h SLA`)}
                            </dd>
                          </div>

                          <div className="rounded-2xl border border-border/75 bg-background p-4 shadow-[0_6px_16px_-10px_rgba(19,38,56,0.1)]">
                            <dt className="text-[11px] text-muted-foreground uppercase">Similar Issues</dt>
                            <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
                              {result.similarReportsCount ?? 0} Found
                            </dd>
                          </div>

                          <div className="col-span-2 rounded-2xl border border-border/75 bg-background p-4 shadow-[0_6px_16px_-10px_rgba(19,38,56,0.1)] sm:col-span-3">
                            <div className="flex items-center justify-between">
                              <dt className="text-[11px] text-muted-foreground uppercase">Confidence Score</dt>
                              <dd className="font-mono text-sm font-bold text-success">
                                {Math.round(result.confidence * 100)}%
                              </dd>
                            </div>
                            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface">
                              <div
                                className="h-full rounded-full bg-success transition-all duration-500"
                                style={{ width: `${Math.round(result.confidence * 100)}%` }}
                              />
                            </div>
                          </div>
                        </dl>

                        {/* AI Insights Panel */}
                        <div className="rounded-2xl border border-border bg-surface/55 p-5">
                          <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-3">
                            <p className="text-xs font-semibold tracking-wider text-copper uppercase">AI Insights</p>
                            {result.isEmergency && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-danger-soft px-2.5 py-0.5 text-[10px] font-semibold text-danger">
                                <ShieldAlert className="size-3" aria-hidden />
                                Safety Alert
                              </span>
                            )}
                          </div>
                          <ul className="mt-3 flex flex-col gap-2">
                            {(result.insightsObservations && result.insightsObservations.length > 0
                              ? result.insightsObservations
                              : [result.executiveSummary ?? result.summary, result.recommendedAction ?? result.reasoning]
                            ).map((obs) => (
                              <li key={obs} className="flex items-start gap-2.5 text-xs leading-relaxed text-foreground/90">
                                <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-copper" />
                                <span>{obs}</span>
                              </li>
                            ))}
                          </ul>
                          {result.recommendedAction && (
                            <p className="mt-3 border-t border-border/50 pt-3 text-xs leading-relaxed text-foreground">
                              <strong className="text-copper uppercase">Recommended Action: </strong>
                              {result.recommendedAction}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </LayeredCardStack>
              </TiltSurface>
            </div>
          </div>
        </RevealBlock>
      </div>
    </section>
  )
}
