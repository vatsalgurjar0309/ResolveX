'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Check,
  Clock,
  Cpu,
  FileSearch,
  Layers,
  Mic,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { EscalationBadge, PriorityLabel, StatusBadge } from '@/components/cas-ui'
import type { EscalationTier, Priority, Status, TriageAnalysis } from '@/lib/types'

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

const samplePrompts = [
  {
    label: 'Electrical Hazard (EN)',
    text: 'Sparks coming from the socket board in Hostel Block C Room 214 with burning smell',
    location: 'Hostel Block C · Room 214',
  },
  {
    label: 'Plumbing Voice (हिन्दी)',
    text: 'हॉस्टल बी के कॉरिडोर में पानी का पाइप लीक हो रहा है और फर्श पर पानी भर गया है',
    location: 'Hostel Block B · Floor 2',
  },
  {
    label: 'IT Outage (EN)',
    text: 'Campus Wi-Fi keeps disconnecting in Central Library 2nd floor during evening hours',
    location: 'Central Library · Floor 2',
  },
]

export function LiveTrackerSection() {
  const [complaints, setComplaints] = useState<PublicTrackComplaint[]>([])
  const [configured, setConfigured] = useState(true)
  const [schemaReady, setSchemaReady] = useState(true)
  const [query, setQuery] = useState('CR-2504')

  useEffect(() => {
    fetch('/api/campus/track')
      .then((r) => r.json())
      .then((d: { configured: boolean; schemaReady: boolean; complaints: PublicTrackComplaint[] }) => {
        setConfigured(d.configured)
        setSchemaReady(d.schemaReady)
        setComplaints(d.complaints ?? [])
      })
      .catch(() => {})
  }, [])

  const matched =
    complaints.find((c) => c.id.toLowerCase() === query.trim().toLowerCase()) ??
    complaints.find((c) => c.title.toLowerCase().includes(query.trim().toLowerCase())) ??
    complaints[0]

  const stages = [
    { key: 'submitted', label: 'Submitted' },
    { key: 'under_review', label: 'Under Review' },
    { key: 'assigned', label: 'Assigned' },
    { key: 'in_progress', label: 'In Progress' },
    { key: 'resolved', label: 'Resolved' },
  ] as const

  const stageOrder = ['submitted', 'under_review', 'assigned', 'in_progress', 'resolved']
  const currentIdx = matched ? stageOrder.indexOf(matched.status) : 0

  return (
    <section id="track" aria-labelledby="track-heading" className="mx-auto w-full max-w-6xl px-6 pt-16">
      <div className="rounded-2xl border bg-card p-6 shadow-editorial sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col gap-1.5">
            <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-copper uppercase">
              <FileSearch className="size-3.5" aria-hidden />
              Live Complaint Tracker
            </span>
            <h2 id="track-heading" className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
              Track Any Campus Ticket in Real Time
            </h2>
            <p className="text-sm text-muted-foreground">
              Enter a ticket ID or pick a sample below to inspect its 5-stage accountability pipeline.
            </p>
          </div>

          <div className="flex w-full max-w-md flex-col gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search complaint ID or keyword"
                placeholder="Search e.g. CR-2504, CR-2499, CR-2495..."
                className="h-11 w-full rounded-lg border bg-background pr-3 pl-10 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {complaints.slice(0, 4).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setQuery(c.id)}
                  className={cn(
                    'rounded-md border px-2 py-0.5 font-mono text-xs transition-colors',
                    matched?.id === c.id ? 'border-primary bg-primary text-primary-foreground' : 'bg-surface hover:bg-muted',
                  )}
                >
                  {c.id}
                </button>
              ))}
            </div>
          </div>
        </div>

        {!matched && (
          <div className="mt-6 rounded-xl border border-dashed bg-surface/40 px-5 py-6 text-xs text-muted-foreground">
            {!configured || !schemaReady
              ? 'Connect Supabase in .env.local and run supabase/schema.sql to track live campus tickets here.'
              : 'No complaints found in Supabase yet. Open Student Portal to initialize sample campus records or submit your first complaint.'}
          </div>
        )}

        {matched && (
          <div className="mt-6 rounded-xl border bg-background/70 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-copper">{matched.id}</span>
                  <PriorityLabel priority={matched.priority} pill />
                  <StatusBadge status={matched.status} />
                  <EscalationBadge tier={matched.escalationTier} />
                </div>
                <h3 className="mt-1 text-base font-semibold sm:text-lg">{matched.title}</h3>
                <p className="text-xs text-muted-foreground">
                  {matched.location} · Department: <strong className="text-foreground">{matched.department}</strong> · Owner:{' '}
                  <strong className="text-foreground">{matched.owner}</strong>
                </p>
              </div>
              <Link
                href="/student"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Open in Student Portal
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>

            {/* 5-Stage Progress Bar */}
            <ol className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {stages.map((s, idx) => {
                const done = idx <= currentIdx
                const current = idx === currentIdx
                return (
                  <li
                    key={s.key}
                    className={cn(
                      'flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs',
                      done ? 'border-primary/25 bg-card font-semibold text-foreground' : 'border-border/70 bg-surface/50 text-muted-foreground',
                      current && 'ring-2 ring-copper/35',
                    )}
                  >
                    <span
                      className={cn(
                        'flex size-5 shrink-0 items-center justify-center rounded-full text-[11px]',
                        done ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                      )}
                    >
                      {done ? <Check className="size-3" aria-hidden /> : idx + 1}
                    </span>
                    <span>{s.label}</span>
                  </li>
                )
              })}
            </ol>
          </div>
        )}
      </div>
    </section>
  )
}

export function WorkflowAndAiSandbox() {
  const [text, setText] = useState(samplePrompts[0].text)
  const [location, setLocation] = useState(samplePrompts[0].location)
  const [loading, setLoading] = useState(false)
  const [analysis, setAnalysis] = useState<(TriageAnalysis & { engine?: string }) | null>(null)

  async function runDemo(customText = text, customLocation = location) {
    setLoading(true)
    try {
      const res = await fetch('/api/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: customText, location: customLocation, details: customText }),
      })
      const data = await res.json()
      if (res.ok) setAnalysis(data)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section id="how-it-works" aria-labelledby="workflow-heading" className="mx-auto w-full max-w-6xl px-6 py-20">
      <div className="flex flex-col items-center text-center">
        <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3.5 py-1 text-xs font-semibold tracking-wider text-copper uppercase shadow-card">
          <Layers className="size-3.5" aria-hidden />
          Upgraded Accountability Workflow
        </span>
        <h2 id="workflow-heading" className="mt-4 font-serif text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          From Student Complaint to Verified Closure
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Every complaint passes through automated AI triage, smart department routing, SLA tracking with 24h/48h/72h
          escalation, and mandatory student verification before ticket closure.
        </p>
      </div>

      <div className="mt-12 grid items-start gap-8 lg:grid-cols-12">
        {/* Exact Upgraded Workflow Diagram */}
        <div className="rounded-2xl border bg-card p-6 shadow-card lg:col-span-6 sm:p-8">
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">System Architecture Flow</p>
          <div className="mt-5 flex flex-col items-center gap-2.5 text-center">
            <div className="w-full max-w-xs rounded-xl border bg-surface px-4 py-2.5 text-sm font-semibold">
              1. Student Complaint <span className="block text-xs font-normal text-muted-foreground">Text · Image · Location · Hindi/EN Voice</span>
            </div>
            <ArrowDown className="size-4 text-copper" aria-hidden />
            <div className="w-full max-w-xs rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-sm">
              <span className="inline-flex items-center gap-1.5">
                <Cpu className="size-4 text-[#d4895c]" aria-hidden />
                2. Intelligent AI Analysis
              </span>
              <span className="mt-0.5 block text-xs font-normal text-primary-foreground/75">
                Emergency keywords · SLA & ETA prediction
              </span>
            </div>
            <ArrowDown className="size-4 text-copper" aria-hidden />
            <div className="grid w-full grid-cols-3 gap-2">
              <div className="rounded-lg border bg-accent-soft/60 px-2 py-2 text-xs font-semibold text-copper">Category</div>
              <div className="rounded-lg border bg-danger-soft/70 px-2 py-2 text-xs font-semibold text-danger">Priority</div>
              <div className="rounded-lg border bg-info-soft/70 px-2 py-2 text-xs font-semibold text-info">Department</div>
            </div>
            <ArrowDown className="size-4 text-copper" aria-hidden />
            <div className="w-full max-w-xs rounded-xl border bg-card px-4 py-2.5 text-sm font-semibold">
              3. Smart Assignment → Department Staff
              <span className="block text-xs font-normal text-muted-foreground">Electrical · Plumbing · IT · Hostel · Admin · Security</span>
            </div>
            <ArrowDown className="size-4 text-copper" aria-hidden />
            <div className="w-full max-w-xs rounded-xl border bg-card px-4 py-2.5 text-sm font-semibold">
              4. Resolution Process
              <span className="block text-xs font-normal text-muted-foreground">Assigned → In Progress → Resolved (+ AI Fix Plan)</span>
            </div>
            <ArrowDown className="size-4 text-copper" aria-hidden />
            <div className="grid w-full max-w-sm grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-success/30 bg-success-soft/60 px-3 py-2.5 text-xs font-semibold text-success">
                5. Student Verification
                <span className="mt-0.5 block font-normal text-foreground/75">Confirm & Rate → Close Ticket</span>
              </div>
              <div className="rounded-xl border border-warning/30 bg-warning-soft/70 px-3 py-2.5 text-xs font-semibold text-warning">
                If Unresolved
                <span className="mt-0.5 block font-normal text-foreground/75">Reopen Ticket → Re-dispatch</span>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive AI Triage Tester */}
        <div className="flex flex-col gap-5 rounded-2xl border bg-card p-6 shadow-editorial lg:col-span-6 sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-copper uppercase">
                <Sparkles className="size-3.5" aria-hidden />
                Interactive AI Engine Test
              </p>
              <h3 className="mt-1 font-serif text-xl font-semibold">Try Live Bilingual Complaint Triage</h3>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-[11px] font-medium">
              <Mic className="size-3 text-copper" aria-hidden />
              Hindi + EN
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {samplePrompts.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => {
                  setText(s.text)
                  setLocation(s.location)
                  runDemo(s.text, s.location)
                }}
                className="rounded-md border bg-surface px-2.5 py-1 text-xs font-medium transition-colors hover:border-copper hover:bg-accent-soft"
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-3">
            <textarea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-label="Complaint description for AI demo"
              className="w-full rounded-xl border bg-background p-3 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
            />
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                aria-label="Campus location"
                className="h-10 flex-1 rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary"
              />
              <button
                type="button"
                disabled={loading || text.trim().length < 4}
                onClick={() => runDemo()}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                {loading ? 'Analyzing…' : 'Run AI Analysis'}
                <ArrowRight className="size-4" aria-hidden />
              </button>
            </div>
          </div>

          {analysis && (
            <div className="rounded-xl border bg-background p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                <div className="flex items-center gap-2">
                  <PriorityLabel priority={analysis.priority} pill />
                  <span className="rounded-md bg-info-soft px-2 py-0.5 text-xs font-semibold text-info">
                    {analysis.department}
                  </span>
                  <span className="rounded-md bg-surface px-2 py-0.5 text-xs font-medium">{analysis.category}</span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                  <Clock className="size-3.5" aria-hidden />
                  {analysis.estimatedResolutionText}
                </span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-foreground">{analysis.reasoning}</p>
              {analysis.emergencyKeywords.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-danger">
                    <ShieldAlert className="size-3.5" aria-hidden />
                    Emergency Keywords:
                  </span>
                  {analysis.emergencyKeywords.map((kw) => (
                    <span key={kw} className="rounded bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger">
                      {kw}
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                <span>Assigned Owner: {analysis.owner}</span>
                <span>Language: {analysis.detectedLanguage}</span>
              </div>
            </div>
          )}

          {!analysis && (
            <div className="flex items-center gap-3 rounded-xl border border-dashed bg-surface/50 px-4 py-4 text-xs text-muted-foreground">
              <AlertTriangle className="size-4 shrink-0 text-copper" aria-hidden />
              Click any sample chip above or press <strong>Run AI Analysis</strong> to inspect emergency detection,
              bilingual routing, and ETA estimation.
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
