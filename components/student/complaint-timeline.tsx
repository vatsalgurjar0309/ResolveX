'use client'

import { useState } from 'react'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  MessageSquarePlus,
  RotateCcw,
  Send,
  ShieldAlert,
  Star,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCampus } from '@/lib/store'
import {
  ApiActionError,
  isLocationErrorCode,
  mapServerLocationCodeToState,
  requestFreshBrowserLocation,
  type LocationCheckState,
} from '@/lib/campus-location'
import { EscalationBadge, PriorityLabel, StatusBadge } from '@/components/cas-ui'
import { LocationPermissionHelp, VerifyCampusLocation } from '@/components/student/verify-campus-location'
import type { Complaint, ComplaintFeedback } from '@/lib/types'

export function ComplaintTimeline({ complaint }: { complaint: Complaint }) {
  const { replyToInfoRequest, confirmComplaintResolved, reopenComplaint, submitComplaintFeedback } = useCampus()

  const [replyText, setReplyText] = useState('')
  const [reopenStep, setReopenStep] = useState<'closed' | 'verify' | 'form'>('closed')
  const [reopenReason, setReopenReason] = useState('')
  const [reopenBusy, setReopenBusy] = useState(false)
  const [reopenError, setReopenError] = useState<string | null>(null)
  const [reopenLocationState, setReopenLocationState] = useState<LocationCheckState>('idle')

  const [staffRating, setStaffRating] = useState(5)
  const [satisfaction, setSatisfaction] = useState<ComplaintFeedback['resolutionSatisfaction']>('Very Satisfied')
  const [qualityFeedback, setQualityFeedback] = useState('')

  const needsVerification = complaint.status === 'resolved' && complaint.verificationStatus === 'pending'
  const canSubmitFeedback = complaint.status === 'resolved' && complaint.verificationStatus === 'confirmed' && !complaint.feedback

  const totalStages = Math.max(1, complaint.timeline.length)
  const doneStages = complaint.timeline.filter((step) => step.done).length
  const progressPct = Math.round((doneStages / totalStages) * 100)

  async function handleReplySubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!replyText.trim()) return
    await replyToInfoRequest(complaint.id, complaint.submittedBy, replyText)
    setReplyText('')
  }

  async function handleReopenSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (reopenBusy) return
    const trimmedReason = reopenReason.trim()
    if (trimmedReason.length < 3) {
      setReopenError('Please describe what remains unresolved (at least 3 characters).')
      return
    }

    setReopenBusy(true)
    setReopenError(null)
    setReopenLocationState('checking')

    try {
      const locResult = await requestFreshBrowserLocation()
      if (!locResult.ok) {
        setReopenLocationState(locResult.state)
        setReopenError(locResult.error)
        return
      }

      setReopenLocationState('on_campus')
      await reopenComplaint(complaint.id, trimmedReason, locResult.sample)
      setReopenReason('')
      setReopenStep('closed')
      setReopenLocationState('idle')
    } catch (err) {
      if (err instanceof ApiActionError && isLocationErrorCode(err.code)) {
        setReopenLocationState(mapServerLocationCodeToState(err.code))
      } else {
        setReopenLocationState('service_error')
      }
      setReopenError(err instanceof Error ? err.message : 'Could not reopen complaint. Please retry.')
    } finally {
      setReopenBusy(false)
    }
  }

  async function handleFeedbackSubmit(e: React.FormEvent) {
    e.preventDefault()
    await submitComplaintFeedback(complaint.id, {
      staffRating,
      resolutionSatisfaction: satisfaction,
      serviceQualityFeedback: qualityFeedback.trim() || 'Satisfactory resolution.',
    })
    setQualityFeedback('')
  }

  return (
    <div className="flex flex-col gap-9">
      {/* Header */}
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-surface px-3 py-1 font-mono text-xs font-semibold text-copper">
              {complaint.id}
            </span>
            <EscalationBadge tier={complaint.escalationTier} />
          </div>
          <StatusBadge status={complaint.status} size="lg" />
        </div>

        <h2 className="font-serif text-2xl font-semibold leading-tight tracking-tight text-pretty text-foreground sm:text-3xl">
          {complaint.title}
        </h2>
        <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {complaint.location} · Submitted {complaint.createdAt} · {complaint.language}
          {complaint.voiceUsed ? ' (Voice)' : ''}
        </p>
      </div>

      {complaint.emergencyKeywords.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-danger-soft/75 px-5 py-3 text-xs text-danger">
          <ShieldAlert className="size-4 shrink-0" aria-hidden />
          <span className="font-semibold">Emergency Signals:</span>
          {complaint.emergencyKeywords.map((kw) => (
            <span key={kw} className="rounded-full bg-white/85 px-2.5 py-0.5 font-medium">
              {kw}
            </span>
          ))}
        </div>
      )}

      <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{complaint.description}</p>

      {complaint.imageDataUrl && (
        <div className="overflow-hidden rounded-2xl border border-border/60 bg-surface/45">
          <img
            src={complaint.imageDataUrl}
            alt={complaint.imageName ?? 'Attached complaint evidence'}
            className="max-h-64 w-full object-cover"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
            <span className="font-semibold text-foreground">
              Image Received · {complaint.imageName ?? 'Uploaded image'}
            </span>
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-copper">
              Intake Assessment Logged ({complaint.department})
            </span>
          </div>
        </div>
      )}

      {/* Clear Ownership Visibility Strip */}
      <dl className="grid grid-cols-2 gap-5 rounded-2xl bg-surface/50 p-5 sm:grid-cols-4 sm:p-6">
        <div>
          <dt className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">Current Owner</dt>
          <dd className="mt-1.5 text-sm font-semibold text-foreground">{complaint.owner}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">Department</dt>
          <dd className="mt-1.5 text-sm font-semibold text-foreground">{complaint.department}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">ETA</dt>
          <dd className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <Clock className="size-3.5 text-copper" aria-hidden />
            {complaint.estimatedResolutionText}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">Priority</dt>
          <dd className="mt-1.5">
            <PriorityLabel priority={complaint.priority} pill />
          </dd>
        </div>
      </dl>

      {/* Info Request Reply */}
      {complaint.infoRequested && (
        <form onSubmit={handleReplySubmit} className="flex flex-col gap-3 rounded-2xl bg-warning-soft/55 p-6">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-warning uppercase">
            <MessageSquarePlus className="size-4" aria-hidden />
            Additional Details Requested
          </p>
          <p className="text-sm text-foreground">{complaint.infoRequestPrompt}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Write your reply for staff..."
              className="h-11 flex-1 rounded-xl bg-card px-4 text-xs outline-none ring-1 ring-border/50 focus:ring-2 focus:ring-primary"
            />
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Send className="size-3.5" aria-hidden />
              Send Reply
            </button>
          </div>
        </form>
      )}

      {/* Resolution Confirmation */}
      {needsVerification && (
        <div className="flex flex-col gap-3.5 rounded-2xl bg-success-soft/55 p-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
            <div>
              <p className="text-sm font-semibold text-foreground">Confirm Resolution</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                Staff marked this complaint resolved. Confirm if solved or reopen to return it to the department queue.
              </p>
            </div>
          </div>

          {reopenStep === 'closed' ? (
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => confirmComplaintResolved(complaint.id)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-success px-5 text-xs font-semibold text-white transition-colors hover:bg-success/90"
              >
                <Check className="size-3.5" aria-hidden />
                Confirm Issue Solved
              </button>
              <button
                type="button"
                onClick={() => {
                  setReopenError(null)
                  setReopenLocationState('idle')
                  setReopenStep('verify')
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-card px-5 text-xs font-semibold text-danger shadow-sm transition-colors hover:bg-danger-soft"
              >
                <RotateCcw className="size-3.5" aria-hidden />
                Reopen Complaint
              </button>
            </div>
          ) : reopenStep === 'verify' ? (
            <VerifyCampusLocation
              compact
              actionLabel="reopen request"
              onVerified={() => {
                setReopenError(null)
                setReopenLocationState('on_campus')
                setReopenStep('form')
              }}
              onCancel={() => {
                setReopenStep('closed')
                setReopenError(null)
                setReopenLocationState('idle')
              }}
            />
          ) : (
            <form onSubmit={handleReopenSubmit} className="flex flex-col gap-3">
              <div className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
                <MapPin className="size-3.5 text-copper" aria-hidden />
                <span>On-campus location verified. Confirming will run a fresh location check.</span>
              </div>
              <input
                required
                minLength={3}
                maxLength={1000}
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                disabled={reopenBusy}
                placeholder="Briefly describe what remains unresolved..."
                className="h-11 rounded-xl bg-card px-4 text-xs outline-none ring-1 ring-border/50 focus:ring-2 focus:ring-danger disabled:opacity-60"
              />
              {reopenError && (
                <div className="flex flex-col gap-2">
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-xs text-danger"
                  >
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    <span>{reopenError}</span>
                  </div>
                  {reopenLocationState === 'permission_blocked' && <LocationPermissionHelp />}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={reopenBusy}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-danger px-5 text-xs font-semibold text-white transition-colors hover:bg-danger/90 disabled:opacity-60"
                >
                  {reopenBusy && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                  {reopenBusy
                    ? reopenLocationState === 'checking'
                      ? 'Verifying Location…'
                      : 'Reopening…'
                    : reopenError
                      ? 'Retry Location & Reopen'
                      : 'Confirm Reopen'}
                </button>
                <button
                  type="button"
                  disabled={reopenBusy}
                  onClick={() => {
                    setReopenStep('closed')
                    setReopenError(null)
                    setReopenLocationState('idle')
                  }}
                  className="h-10 rounded-xl bg-card px-4 text-xs font-medium disabled:opacity-60"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Feedback & Rating */}
      {canSubmitFeedback && (
        <form onSubmit={handleFeedbackSubmit} className="flex flex-col gap-4 rounded-2xl bg-accent-soft/45 p-6">
          <p className="text-xs font-semibold tracking-wider text-copper uppercase">Share Resolution Feedback</p>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setStaffRating(star)}
                aria-label={`Rate ${star} stars`}
                className="p-0.5 transition-transform hover:scale-110"
              >
                <Star
                  className={cn('size-5', star <= staffRating ? 'fill-copper text-copper' : 'text-border')}
                  aria-hidden
                />
              </button>
            ))}
            <span className="ml-2 text-xs font-semibold">{staffRating} / 5</span>
          </div>

          <select
            value={satisfaction}
            onChange={(e) => setSatisfaction(e.target.value as ComplaintFeedback['resolutionSatisfaction'])}
            aria-label="Resolution satisfaction"
            className="h-10 rounded-xl bg-card px-3.5 text-xs outline-none ring-1 ring-border/40"
          >
            <option value="Very Satisfied">Very Satisfied</option>
            <option value="Satisfied">Satisfied</option>
            <option value="Neutral">Neutral</option>
            <option value="Dissatisfied">Dissatisfied</option>
          </select>

          <textarea
            rows={2}
            value={qualityFeedback}
            onChange={(e) => setQualityFeedback(e.target.value)}
            placeholder="How was the repair quality and responsiveness?"
            className="rounded-xl bg-card p-3.5 text-xs outline-none ring-1 ring-border/40 focus:ring-2 focus:ring-primary"
          />

          <button
            type="submit"
            className="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Submit Rating &amp; Close
          </button>
        </form>
      )}

      {complaint.feedback && (
        <div className="rounded-2xl bg-success-soft/45 p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-success uppercase">Verified &amp; Rated</span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-copper">
              <Star className="size-3.5 fill-copper text-copper" aria-hidden />
              {complaint.feedback.staffRating}/5 · {complaint.feedback.resolutionSatisfaction}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-foreground">&ldquo;{complaint.feedback.serviceQualityFeedback}&rdquo;</p>
        </div>
      )}

      {/* Large Animated Resolution Timeline */}
      <div>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
            Resolution Timeline
          </p>
          <span className="text-xs font-semibold tabular-nums text-navy">
            {doneStages} of {totalStages} stages complete ({progressPct}%)
          </span>
        </div>

        <div className="mb-7 h-1.5 w-full overflow-hidden rounded-full bg-surface">
          <div
            className="h-full rounded-full bg-primary transition-all duration-700 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <ol className="flex flex-col">
          {complaint.timeline.map((e, i) => {
            const isLast = i === complaint.timeline.length - 1
            const isCurrent = e.done && !complaint.timeline[i + 1]?.done && complaint.status !== 'resolved'
            return (
              <li key={e.id} className="flex gap-5">
                <div className="flex flex-col items-center">
                  <span
                    className={cn(
                      'flex size-7 shrink-0 items-center justify-center rounded-full transition-all duration-500',
                      e.done
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'bg-surface text-muted-foreground',
                      isCurrent && 'ring-4 ring-copper/25',
                    )}
                  >
                    {e.done ? (
                      <Check className="size-3.5" strokeWidth={2.75} aria-hidden />
                    ) : (
                      <span className="size-1.5 rounded-full bg-muted-foreground/45" />
                    )}
                  </span>
                  {!isLast && (
                    <span
                      aria-hidden
                      className={cn(
                        'w-0.5 flex-1 transition-colors duration-500',
                        e.done ? 'bg-primary/40' : 'bg-surface',
                      )}
                    />
                  )}
                </div>
                <div className={cn('flex flex-col gap-1 pt-0.5', !isLast && 'pb-7')}>
                  <p
                    className={cn(
                      'text-sm font-semibold leading-snug sm:text-base',
                      e.done ? 'text-foreground' : 'text-muted-foreground/75',
                    )}
                  >
                    {e.label}
                  </p>
                  {e.detail && <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">{e.detail}</p>}
                  <p className="text-[11px] font-medium text-muted-foreground/70">{e.at}</p>
                </div>
              </li>
            )
          })}
        </ol>
      </div>

      {/* Remarks */}
      {complaint.remarks.length > 0 && (
        <div className="pt-2">
          <p className="mb-3.5 text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
            Activity Notes
          </p>
          <ul className="flex flex-col gap-3">
            {complaint.remarks.map((r) => (
              <li key={r.id} className="rounded-2xl bg-surface/50 px-5 py-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">{r.author}</span>
                  <span className="text-[11px] text-muted-foreground">{r.createdAt}</span>
                </div>
                <p className="mt-1.5 leading-relaxed text-muted-foreground">{r.text}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
