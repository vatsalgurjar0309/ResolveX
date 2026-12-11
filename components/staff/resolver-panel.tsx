'use client'

import { useState } from 'react'
import { AlertTriangle, Check, Clock, Copy, Loader2, RotateCw, Send } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCampus } from '@/lib/store'
import type { Complaint, ResolutionPlan } from '@/lib/types'

export type PlanState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; plan: ResolutionPlan }

export function ResolverPanel({
  ticket,
  staffName,
  planState,
  onLoadPlan,
}: {
  ticket: Complaint
  staffName: string
  planState: PlanState
  onLoadPlan: () => void
}) {
  const { addComplaintRemark } = useCampus()

  const [doneSteps, setDoneSteps] = useState<Set<number>>(new Set())
  const [copied, setCopied] = useState(false)
  const [sentUpdate, setSentUpdate] = useState(false)

  function toggleStep(i: number) {
    setDoneSteps((prev) => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })
  }

  const totalSteps = planState.status === 'ready' ? Math.max(1, planState.plan.steps.length) : 1
  const completedCount = planState.status === 'ready' ? doneSteps.size : 0
  const checklistPct = Math.round((completedCount / totalSteps) * 100)

  return (
    <div className="rounded-3xl bg-card p-7 shadow-[0_14px_40px_-16px_rgba(19,38,56,0.08)] sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="h-0.5 w-5 bg-copper" />
          <p className="text-[11px] font-semibold tracking-[0.16em] text-copper uppercase">
            Technician Field Guide · {ticket.id}
          </p>
        </div>
        {planState.status === 'idle' && (
          <button
            type="button"
            onClick={onLoadPlan}
            className="rounded-xl bg-surface px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            Draft Fix Plan
          </button>
        )}
        {planState.status === 'ready' && (
          <span className="text-xs font-semibold tabular-nums text-navy">
            {completedCount}/{totalSteps} steps done
          </span>
        )}
      </div>

      {planState.status === 'idle' && (
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          Generate a tailored safety checklist, likely root cause, required materials, and student update for {ticket.id}.
        </p>
      )}

      {planState.status === 'loading' && (
        <div className="mt-5 flex items-center gap-2.5 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-copper" aria-hidden />
          Preparing step-by-step fix plan for {ticket.id}…
        </div>
      )}

      {planState.status === 'error' && (
        <div className="mt-5 flex items-center justify-between gap-2 rounded-2xl bg-danger-soft/75 p-4 text-xs text-danger">
          <span>{planState.message}</span>
          <button type="button" onClick={onLoadPlan} className="inline-flex items-center gap-1 font-semibold underline">
            <RotateCw className="size-3" aria-hidden /> Retry
          </button>
        </div>
      )}

      {planState.status === 'ready' && (
        <div className="mt-5 flex flex-col gap-5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full bg-success transition-all duration-500 ease-out"
              style={{ width: `${checklistPct}%` }}
            />
          </div>

          <p className="text-sm leading-relaxed text-foreground">{planState.plan.diagnosis}</p>

          {planState.plan.safetyNote && (
            <p className="flex items-start gap-2.5 rounded-2xl bg-danger-soft/70 px-4 py-3 text-xs leading-relaxed text-danger">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{planState.plan.safetyNote}</span>
            </p>
          )}

          <ol className="flex flex-col gap-2.5">
            {planState.plan.steps.map((s, idx) => (
              <li key={s.title}>
                <button
                  type="button"
                  onClick={() => toggleStep(idx)}
                  className="flex w-full items-start gap-3.5 rounded-2xl bg-surface/45 px-4 py-3.5 text-left text-xs transition-all hover:bg-surface/80"
                >
                  <span
                    className={cn(
                      'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold transition-colors',
                      doneSteps.has(idx) ? 'bg-success text-white' : 'bg-card text-primary shadow-sm',
                    )}
                  >
                    {doneSteps.has(idx) ? <Check className="size-3" aria-hidden /> : idx + 1}
                  </span>
                  <span className={cn('leading-relaxed', doneSteps.has(idx) && 'line-through opacity-65')}>
                    <strong className="block text-sm font-semibold text-foreground">{s.title}</strong>
                    <span className="mt-0.5 block text-muted-foreground">{s.detail}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface/40 px-4 py-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <Clock className="size-3.5 text-copper" aria-hidden />
              Est. {planState.plan.estimatedHours}h
            </span>
            <span className="truncate">{planState.plan.materials.slice(0, 3).join(' · ')}</span>
          </div>

          <div className="rounded-2xl bg-surface/55 p-5">
            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              Suggested Update for {ticket.submittedBy}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-foreground sm:text-sm">{planState.plan.studentUpdate}</p>
            <div className="mt-3.5 flex gap-2.5">
              <button
                type="button"
                disabled={sentUpdate}
                onClick={async () => {
                  await addComplaintRemark(ticket.id, staffName, 'staff', planState.plan.studentUpdate)
                  setSentUpdate(true)
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
              >
                <Send className="size-3.5" aria-hidden />
                {sentUpdate ? 'Update Sent' : 'Send Update'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard?.writeText(planState.plan.studentUpdate)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-card px-4 text-xs font-medium shadow-sm transition-colors hover:bg-background"
              >
                <Copy className="size-3.5" aria-hidden />
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
