'use client'

import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  MessageSquarePlus,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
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
import { LocationPermissionHelp, VerifyCampusLocation } from '@/components/student/verify-campus-location'
import type { Complaint, ComplaintFeedback, Status } from '@/lib/types'

const TIMELINE_STAGES: ReadonlyArray<{ key: Status; label: string }> = [
  { key: 'submitted', label: 'Submitted' },
  { key: 'under_review', label: 'Under review' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'resolved', label: 'Resolved' },
]

const STAGE_ORDER: Status[] = ['submitted', 'under_review', 'assigned', 'in_progress', 'resolved']

export function StudentComplaintDetails({
  complaint,
  onBack,
}: {
  complaint: Complaint
  onBack: () => void
}) {
  const { replyToInfoRequest, confirmComplaintResolved, reopenComplaint, submitComplaintFeedback } = useCampus()

  const [replyText, setReplyText] = useState('')
  const [replyBusy, setReplyBusy] = useState(false)
  const [reopenStep, setReopenStep] = useState<'closed' | 'verify' | 'form'>('closed')
  const [reopenReason, setReopenReason] = useState('')
  const [reopenBusy, setReopenBusy] = useState(false)
  const [reopenError, setReopenError] = useState<string | null>(null)
  const [reopenLocationState, setReopenLocationState] = useState<LocationCheckState>('idle')

  const [staffRating, setStaffRating] = useState(5)
  const [satisfaction, setSatisfaction] = useState<ComplaintFeedback['resolutionSatisfaction']>('Very Satisfied')
  const [qualityFeedback, setQualityFeedback] = useState('')
  const [feedbackBusy, setFeedbackBusy] = useState(false)

  const needsVerification = complaint.status === 'resolved' && complaint.verificationStatus === 'pending'
  const canSubmitFeedback =
    complaint.status === 'resolved' && complaint.verificationStatus === 'confirmed' && !complaint.feedback

  const currentIdx = Math.max(0, STAGE_ORDER.indexOf(complaint.status))
  const progressPct = (currentIdx / (TIMELINE_STAGES.length - 1)) * 100
  const latestRemark = complaint.remarks[complaint.remarks.length - 1]
  const latestDoneStage = [...complaint.timeline].reverse().find((s) => s.done)

  async function handleReplySubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!replyText.trim() || replyBusy) return
    setReplyBusy(true)
    try {
      await replyToInfoRequest(complaint.id, complaint.submittedBy, replyText.trim())
      setReplyText('')
    } finally {
      setReplyBusy(false)
    }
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
    if (feedbackBusy) return
    setFeedbackBusy(true)
    try {
      await submitComplaintFeedback(complaint.id, {
        staffRating,
        resolutionSatisfaction: satisfaction,
        serviceQualityFeedback: qualityFeedback.trim(),
      })
    } finally {
      setFeedbackBusy(false)
    }
  }

  const statusBadgeClass =
    complaint.status === 'resolved'
      ? 'border-[#65D98B]/30 bg-[#65D98B]/15 text-[#65D98B]'
      : complaint.escalationTier > 0
        ? 'border-[#F87171]/30 bg-[#F87171]/15 text-[#F87171]'
        : 'border-[#D5F64A]/30 bg-[#D5F64A]/12 text-[#D5F64A]'

  const priorityClass =
    complaint.priority === 'critical'
      ? 'text-[#F87171]'
      : complaint.priority === 'high'
        ? 'text-[#F2BA49]'
        : complaint.priority === 'medium'
          ? 'text-[#D5F64A]'
          : 'text-[#A3ACA5]'

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-200">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[#A3ACA5] transition-colors hover:text-[#F5F5ED]"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Back
        </button>
        <span className="font-mono text-xs text-[#A3ACA5]">Ticket #{complaint.id}</span>
      </div>

      {/* Main Header Card */}
      <section className="rounded-2xl border border-[#303C32] bg-[#19211C] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#D5F64A]">#{complaint.id}</span>
              <span className={cn('rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize', statusBadgeClass)}>
                {complaint.status.replace('_', ' ')}
              </span>
              {complaint.isEmergency && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#F87171]/40 bg-[#F87171]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#F87171]">
                  <ShieldAlert className="size-3" aria-hidden />
                  Emergency
                </span>
              )}
            </div>
            <h2 className="mt-2 text-xl font-bold tracking-tight text-[#F5F5ED] sm:text-2xl">
              {complaint.title}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#A3ACA5]">
              {complaint.description}
            </p>
          </div>
        </div>

        {/* Key Metadata Row */}
        <dl className="mt-6 grid gap-4 border-t border-[#303C32] pt-5 sm:grid-cols-4">
          <div>
            <dt className="text-xs text-[#A3ACA5]">Assigned to</dt>
            <dd className="mt-1 text-sm font-semibold text-[#F5F5ED]">
              {complaint.owner || complaint.department}
              <span className="block text-xs font-normal text-[#A3ACA5]">{complaint.department}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#A3ACA5]">Campus location</dt>
            <dd className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-[#F5F5ED]">
              <MapPin className="size-3.5 shrink-0 text-[#D5F64A]" aria-hidden />
              <span className="truncate">{complaint.location}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#A3ACA5]">Priority</dt>
            <dd className={cn('mt-1 text-sm font-semibold capitalize', priorityClass)}>
              {complaint.priority}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#A3ACA5]">Estimated resolution</dt>
            <dd className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-[#F5F5ED]">
              <Clock className="size-3.5 shrink-0 text-[#A3ACA5]" aria-hidden />
              <span>{complaint.estimatedResolutionText}</span>
            </dd>
          </div>
        </dl>

        {/* Latest Update Highlight */}
        {(latestRemark || latestDoneStage) && (
          <div className="mt-5 rounded-xl border border-[#303C32] bg-[#111714] px-4 py-3">
            <p className="text-[11px] font-semibold tracking-wider text-[#D5F64A] uppercase">
              Latest update
            </p>
            <p className="mt-1 text-sm text-[#F5F5ED]">
              {latestRemark ? latestRemark.text : latestDoneStage?.label}
            </p>
            <p className="mt-0.5 text-xs text-[#A3ACA5]">
              {latestRemark
                ? `${latestRemark.author} · ${latestRemark.createdAt}`
                : latestDoneStage?.at}
            </p>
          </div>
        )}

        {/* 5-Stage Progress Timeline */}
        <div className="mt-6 border-t border-[#303C32] pt-6">
          <p className="mb-4 text-xs font-semibold text-[#A3ACA5]">Progress timeline</p>

          {/* Desktop Horizontal */}
          <div className="hidden sm:block">
            <div className="relative mx-8 h-[2px] bg-[#303C32]">
              <div
                className="h-full bg-[#65D98B] transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="-mt-[13px] grid grid-cols-5 gap-2 text-center">
              {TIMELINE_STAGES.map((st, idx) => {
                const done = idx < currentIdx || (complaint.status === 'resolved' && idx === currentIdx)
                const active = idx === currentIdx && complaint.status !== 'resolved'
                const stepRecord = complaint.timeline.find((t) => t.stage === st.key)
                return (
                  <div key={st.key} className="flex flex-col items-center gap-1.5">
                    <span
                      className={cn(
                        'flex size-6 items-center justify-center rounded-full border text-[11px] font-bold transition-all',
                        done
                          ? 'border-[#65D98B] bg-[#65D98B] text-[#111714]'
                          : active
                            ? 'border-[#D5F64A] bg-[#19211C] text-[#D5F64A] ring-4 ring-[#D5F64A]/20'
                            : 'border-[#303C32] bg-[#111714] text-[#A3ACA5]',
                      )}
                    >
                      {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : idx + 1}
                    </span>
                    <span
                      className={cn(
                        'text-xs font-medium',
                        done || active ? 'text-[#F5F5ED]' : 'text-[#A3ACA5]',
                      )}
                    >
                      {st.label}
                    </span>
                    {stepRecord?.done && (
                      <span className="font-mono text-[10px] text-[#A3ACA5]">{stepRecord.at}</span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Mobile Vertical */}
          <div className="flex flex-col gap-3 sm:hidden">
            {TIMELINE_STAGES.map((st, idx) => {
              const done = idx < currentIdx || (complaint.status === 'resolved' && idx === currentIdx)
              const active = idx === currentIdx && complaint.status !== 'resolved'
              return (
                <div key={st.key} className="flex items-center gap-3">
                  <span
                    className={cn(
                      'flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold',
                      done
                        ? 'border-[#65D98B] bg-[#65D98B] text-[#111714]'
                        : active
                          ? 'border-[#D5F64A] bg-[#19211C] text-[#D5F64A]'
                          : 'border-[#303C32] bg-[#111714] text-[#A3ACA5]',
                    )}
                  >
                    {done ? <Check className="size-3" strokeWidth={3} aria-hidden /> : idx + 1}
                  </span>
                  <span className={cn('text-xs font-medium', done || active ? 'text-[#F5F5ED]' : 'text-[#A3ACA5]')}>
                    {st.label}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Info Requested Banner */}
      {complaint.infoRequested && (
        <form
          onSubmit={handleReplySubmit}
          className="flex flex-col gap-3 rounded-2xl border border-[#F2BA49]/35 bg-[#F2BA49]/10 p-5"
        >
          <p className="flex items-center gap-2 text-xs font-bold text-[#F2BA49] uppercase">
            <MessageSquarePlus className="size-4" aria-hidden />
            Additional details requested
          </p>
          <p className="text-sm text-[#F5F5ED]">{complaint.infoRequestPrompt}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Write your reply for staff..."
              className="h-10 flex-1 rounded-xl border border-[#303C32] bg-[#101713] px-3.5 text-sm text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
            />
            <button
              type="submit"
              disabled={replyBusy || !replyText.trim()}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#D5F64A] px-5 text-xs font-bold text-[#111714] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {replyBusy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Send className="size-3.5" aria-hidden />}
              Send reply
            </button>
          </div>
        </form>
      )}

      {/* Student Verification Actions when Resolved */}
      {needsVerification && (
        <section className="flex flex-col gap-4 rounded-2xl border border-[#65D98B]/35 bg-[#19211C] p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-[#65D98B]" aria-hidden />
            <div>
              <h3 className="text-base font-bold text-[#F5F5ED]">Confirm resolution</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-[#A3ACA5]">
                Staff marked this issue as resolved. Please confirm the fix or reopen the ticket if the problem continues.
              </p>
            </div>
          </div>

          {reopenStep === 'closed' ? (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => confirmComplaintResolved(complaint.id)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#65D98B] px-5 text-xs font-bold text-[#111714] transition-opacity hover:opacity-90"
              >
                <Check className="size-3.5" strokeWidth={3} aria-hidden />
                Confirm fix
              </button>
              <button
                type="button"
                onClick={() => {
                  setReopenError(null)
                  setReopenLocationState('idle')
                  setReopenStep('verify')
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#F87171]/40 bg-[#F87171]/10 px-5 text-xs font-semibold text-[#F87171] transition-colors hover:bg-[#F87171]/20"
              >
                <RotateCcw className="size-3.5" aria-hidden />
                Reopen complaint
              </button>
            </div>
          ) : reopenStep === 'verify' ? (
            <div className="rounded-xl border border-[#303C32] bg-[#111714] p-4">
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
            </div>
          ) : (
            <form onSubmit={handleReopenSubmit} className="flex flex-col gap-3 rounded-xl border border-[#303C32] bg-[#111714] p-4">
              <p className="text-xs font-semibold text-[#65D98B]">
                Campus verified · Describe why this complaint needs to be reopened
              </p>
              <textarea
                rows={2}
                required
                disabled={reopenBusy}
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="Describe what remains unresolved..."
                className="rounded-xl border border-[#303C32] bg-[#101713] p-3 text-sm text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
              />
              {reopenError && (
                <div className="space-y-2">
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3 py-2 text-xs text-[#F87171]"
                  >
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>{reopenError}</span>
                  </div>
                  {reopenLocationState === 'permission_blocked' && <LocationPermissionHelp />}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={reopenBusy}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F87171] px-4 text-xs font-bold text-[#111714] disabled:opacity-60"
                >
                  {reopenBusy && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                  {reopenBusy ? 'Verifying & reopening…' : 'Confirm reopen'}
                </button>
                <button
                  type="button"
                  disabled={reopenBusy}
                  onClick={() => {
                    setReopenStep('closed')
                    setReopenError(null)
                  }}
                  className="h-10 rounded-xl border border-[#303C32] bg-[#19211C] px-4 text-xs font-semibold text-[#F5F5ED]"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Feedback Form */}
      {canSubmitFeedback && (
        <form
          id="feedback"
          onSubmit={handleFeedbackSubmit}
          className="flex flex-col gap-4 rounded-2xl border border-[#303C32] bg-[#19211C] p-5 sm:p-6"
        >
          <div>
            <h3 className="text-base font-bold text-[#F5F5ED]">Rate resolution quality</h3>
            <p className="mt-0.5 text-xs text-[#A3ACA5]">Share feedback on how this issue was handled.</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setStaffRating(n)}
                aria-label={`Rate ${n} out of 5 stars`}
                className={cn(
                  'inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-xs font-semibold transition-colors',
                  staffRating >= n
                    ? 'border-[#D5F64A] bg-[#D5F64A]/15 text-[#D5F64A]'
                    : 'border-[#303C32] bg-[#111714] text-[#A3ACA5]',
                )}
              >
                <Star className="size-3.5 fill-current" aria-hidden />
                {n}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {(['Very Satisfied', 'Satisfied', 'Neutral', 'Dissatisfied'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setSatisfaction(opt)}
                className={cn(
                  'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                  satisfaction === opt
                    ? 'border-[#D5F64A] bg-[#D5F64A] text-[#111714]'
                    : 'border-[#303C32] bg-[#111714] text-[#A3ACA5] hover:text-[#F5F5ED]',
                )}
              >
                {opt}
              </button>
            ))}
          </div>
          <textarea
            rows={2}
            value={qualityFeedback}
            onChange={(e) => setQualityFeedback(e.target.value)}
            placeholder="Optional feedback comment..."
            className="rounded-xl border border-[#303C32] bg-[#101713] p-3 text-sm text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
          />
          <button
            type="submit"
            disabled={feedbackBusy}
            className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl bg-[#D5F64A] px-5 text-xs font-bold text-[#111714] hover:opacity-90 disabled:opacity-60"
          >
            {feedbackBusy && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
            Submit feedback
          </button>
        </form>
      )}

      {complaint.feedback && (
        <section className="rounded-2xl border border-[#65D98B]/30 bg-[#19211C] p-5">
          <p className="text-xs font-semibold text-[#65D98B]">
            Feedback recorded · {complaint.feedback.staffRating}/5 ({complaint.feedback.resolutionSatisfaction})
          </p>
          {complaint.feedback.serviceQualityFeedback && (
            <p className="mt-1.5 text-sm text-[#F5F5ED]">{complaint.feedback.serviceQualityFeedback}</p>
          )}
        </section>
      )}

      {/* Photo Evidence + AI Evidence Review + Staff Updates */}
      <div className="grid gap-6 lg:grid-cols-2">
        {complaint.imageDataUrl && (
          <section className="rounded-2xl border border-[#303C32] bg-[#19211C] p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#F5F5ED]">
              <Camera className="size-4 text-[#D5F64A]" aria-hidden />
              Photo evidence
            </h3>
            <div className="mt-3 overflow-hidden rounded-xl border border-[#303C32] bg-[#111714]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={complaint.imageDataUrl}
                alt={complaint.imageName ?? 'Submitted photo evidence'}
                className="max-h-56 w-full object-cover"
              />
            </div>
            {complaint.photoEvidenceReview?.status === 'verified' ? (
              <div className="mt-3 space-y-1.5 rounded-xl border border-[#303C32] bg-[#111714] p-3 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#65D98B]/15 px-2.5 py-0.5 font-semibold text-[#65D98B]">
                    <ShieldCheck className="size-3" aria-hidden />
                    {complaint.photoEvidenceReview.relevance}
                  </span>
                  <span className="rounded-full bg-[#19211C] px-2.5 py-0.5 text-[#A3ACA5]">
                    {complaint.photoEvidenceReview.imageIntegrity}
                  </span>
                </div>
                <p className="text-[#F5F5ED]">
                  {complaint.photoEvidenceReview.reason || complaint.photoEvidenceReview.visibleObservations}
                </p>
              </div>
            ) : (
              <p className="mt-2.5 text-xs text-[#A3ACA5]">Awaiting staff review</p>
            )}
          </section>
        )}

        {/* Staff Updates & Resolution Notes */}
        <section className={cn('rounded-2xl border border-[#303C32] bg-[#19211C] p-5', !complaint.imageDataUrl && 'lg:col-span-2')}>
          <h3 className="text-sm font-bold text-[#F5F5ED]">Staff updates &amp; resolution notes</h3>
          {complaint.remarks.length === 0 ? (
            <p className="mt-3 text-xs text-[#A3ACA5]">No staff notes recorded yet.</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {complaint.remarks.map((r) => (
                <li
                  key={r.id}
                  className="rounded-xl border border-[#303C32] bg-[#111714] px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#F5F5ED]">{r.author}</span>
                    <span className="font-mono text-[10px] text-[#A3ACA5]">{r.createdAt}</span>
                  </div>
                  <p className="mt-1 leading-relaxed text-[#A3ACA5]">{r.text}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
