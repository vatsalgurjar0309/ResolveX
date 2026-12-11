'use client'

import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  HelpCircle,
  Loader2,
  MapPin,
  Maximize2,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Complaint, Status } from '@/lib/types'
import { ResolverPanel, type PlanState } from '@/components/staff/resolver-panel'
import {
  formatShortDate,
  getResolutionNote,
  getSlaSummary,
  StaffPriorityBadge,
  StaffStatusBadge,
} from '@/components/staff/staff-ui'

const STAFF_STATUS_OPTIONS: { value: Status; label: string }[] = [
  { value: 'assigned', label: 'Assigned' },
  { value: 'under_review', label: 'Under review' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Resolved' },
]

export function StaffTicketDetailsView({
  ticket,
  staffName,
  planState,
  onLoadPlan,
  onBack,
  onOpenResolve,
  onUpdateStatus,
  onAcceptTicket,
  onAddRemark,
  onRequestInfo,
}: {
  ticket: Complaint
  staffName: string
  planState: PlanState
  onLoadPlan: () => void
  onBack: () => void
  onOpenResolve: () => void
  onUpdateStatus: (nextStatus: Status, note?: string) => Promise<void>
  onAcceptTicket: () => Promise<void>
  onAddRemark: (text: string) => Promise<void>
  onRequestInfo: (question: string) => Promise<void>
}) {
  const sla = getSlaSummary(ticket)
  const [nextStatus, setNextStatus] = useState<Status>(
    ticket.status === 'submitted' ? 'under_review' : ticket.status,
  )
  const [statusNote, setStatusNote] = useState('')
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [statusSavedMsg, setStatusSavedMsg] = useState<string | null>(null)

  const [commTab, setCommTab] = useState<'remark' | 'info'>('remark')
  const [commText, setCommText] = useState('')
  const [commBusy, setCommBusy] = useState(false)
  const [commError, setCommError] = useState<string | null>(null)

  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [showAiGuide, setShowAiGuide] = useState(false)

  async function handleStatusSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (updatingStatus) return
    if (nextStatus === 'resolved') {
      onOpenResolve()
      return
    }
    setStatusError(null)
    setStatusSavedMsg(null)
    setUpdatingStatus(true)
    try {
      await onUpdateStatus(nextStatus, statusNote.trim() || undefined)
      setStatusNote('')
      setStatusSavedMsg('Status updated')
      setTimeout(() => setStatusSavedMsg(null), 2500)
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to update status.')
    } finally {
      setUpdatingStatus(false)
    }
  }

  async function handleCommSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (commBusy || !commText.trim()) return
    setCommError(null)
    setCommBusy(true)
    try {
      if (commTab === 'remark') {
        await onAddRemark(commText.trim())
      } else {
        await onRequestInfo(commText.trim())
      }
      setCommText('')
    } catch (err) {
      setCommError(err instanceof Error ? err.message : 'Failed to send update.')
    } finally {
      setCommBusy(false)
    }
  }

  const evidence = ticket.photoEvidenceReview

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A3ACA5] transition-colors hover:text-[#F5F5ED]"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            Ticket details
          </button>
          <h1 className="mt-2 text-2xl font-bold tracking-[-0.02em] text-[#F5F5ED] sm:text-3xl">
            {ticket.title}
          </h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-[#303C32] bg-[#19211C] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#D5F64A]">
              {ticket.id}
            </span>
            <StaffPriorityBadge priority={ticket.priority} />
            <StaffStatusBadge status={ticket.status} isOverdue={sla.isOverdue} />
            {ticket.escalationTier > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#F87171]/35 bg-[#F87171]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#F87171]">
                <ShieldAlert className="size-3" aria-hidden />
                {sla.escalationText}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!ticket.acceptedByStaff && ticket.status !== 'resolved' && (
            <button
              type="button"
              onClick={() => void onAcceptTicket()}
              className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-[#303C32] bg-[#19211C] px-4 text-xs font-semibold text-[#F5F5ED] transition-colors hover:border-[#D5F64A]/60"
            >
              <Check className="size-3.5 text-[#D5F64A]" aria-hidden />
              Accept ticket
            </button>
          )}
          {ticket.status !== 'resolved' && (
            <button
              type="button"
              onClick={onOpenResolve}
              className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-[#D5F64A] px-4 text-xs font-bold text-[#111714] transition-opacity hover:opacity-90"
            >
              <CheckCircle2 className="size-3.5" aria-hidden />
              Resolve complaint
            </button>
          )}
        </div>
      </div>

      {ticket.reopenReason && (
        <div className="flex items-start gap-3 rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 p-4 text-xs text-[#F87171]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>
            <p className="font-bold">Reopened by student</p>
            <p className="mt-0.5 text-[#F5F5ED]/90">{ticket.reopenReason}</p>
          </div>
        </div>
      )}

      {/* Top 3-column Info + Description/Evidence + AI Evidence Review */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Card 1: SLA, Assignment & Location */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#303C32] bg-[#19211C] p-5 text-xs">
          <div className="space-y-4">
            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 size-4 shrink-0 text-[#A3ACA5]" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A3ACA5]">Timeline &amp; SLA</p>
                <div className="mt-2 space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A3ACA5]">Reported</span>
                    <span className="font-medium text-[#F5F5ED]">{formatShortDate(ticket.createdAt)}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A3ACA5]">SLA due</span>
                    <span
                      className={cn(
                        'font-semibold',
                        sla.isOverdue ? 'text-[#F87171]' : sla.isApproaching ? 'text-[#F2BA49]' : 'text-[#65D98B]',
                      )}
                    >
                      {sla.dueText}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A3ACA5]">Status</span>
                    <span
                      className={cn(
                        'font-semibold',
                        sla.isOverdue ? 'text-[#F87171]' : sla.isApproaching ? 'text-[#F2BA49]' : 'text-[#65D98B]',
                      )}
                    >
                      {sla.statusLabel}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-[#303C32] pt-3.5">
              <div className="flex items-start gap-2.5">
                <UserCheck className="mt-0.5 size-4 shrink-0 text-[#A3ACA5]" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A3ACA5]">Assignment</p>
                  <p className="mt-1 font-semibold text-[#F5F5ED]">
                    {ticket.owner}
                    {ticket.owner === staffName ? ' (You)' : ''}
                  </p>
                  <p className="mt-0.5 text-[#A3ACA5]">{ticket.department} · {ticket.category}</p>
                </div>
              </div>
            </div>

            <div className="border-t border-[#303C32] pt-3.5">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-[#A3ACA5]" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A3ACA5]">Location</p>
                  <p className="mt-1 font-semibold text-[#F5F5ED]">{ticket.building}</p>
                  <p className="mt-0.5 text-[#A3ACA5]">{ticket.location}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-[#303C32] pt-3 text-[11px] text-[#A3ACA5]">
            Escalation: <span className="font-semibold text-[#F5F5ED]">{sla.escalationText}</span>
          </div>
        </div>

        {/* Card 2: Complaint Description & Uploaded Evidence */}
        <div className="flex flex-col gap-4 rounded-xl border border-[#303C32] bg-[#19211C] p-5 text-xs">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A3ACA5]">
              Complaint description
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#F5F5ED]">{ticket.description}</p>
          </div>

          <div className="mt-auto">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#A3ACA5]">
              Evidence ({ticket.imageDataUrl ? 1 : 0})
            </p>
            {ticket.imageDataUrl ? (
              <div className="group relative overflow-hidden rounded-lg border border-[#303C32] bg-[#101713]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ticket.imageDataUrl}
                  alt={ticket.imageName ?? 'Submitted photo evidence'}
                  className="max-h-48 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Enlarge evidence photo"
                  className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md border border-[#303C32] bg-[#111714]/85 px-2 py-1 text-[11px] font-semibold text-[#F5F5ED] backdrop-blur-xs transition-colors hover:border-[#D5F64A]"
                >
                  <Maximize2 className="size-3" aria-hidden />
                  Zoom
                </button>
                {ticket.imageName && (
                  <p className="border-t border-[#303C32] px-3 py-1.5 text-[11px] text-[#A3ACA5]">
                    {ticket.imageName}
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-[#303C32] bg-[#101713] px-4 py-6 text-center text-[#A3ACA5]">
                No photo evidence attached.
              </div>
            )}
          </div>
        </div>

        {/* Card 3: AI Evidence Review */}
        <div className="flex flex-col gap-3 rounded-xl border border-[#303C32] bg-[#19211C] p-5 text-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A3ACA5]">AI evidence review</p>

          {!ticket.imageDataUrl ? (
            <p className="leading-relaxed text-[#A3ACA5]">
              No image was submitted with this complaint. Inspect the site directly.
            </p>
          ) : evidence?.status === 'verified' ? (
            <div className="flex flex-col gap-2.5">
              <div
                className={cn(
                  'inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                  evidence.relevance === 'Supports the report'
                    ? 'border-[#65D98B]/35 bg-[#65D98B]/15 text-[#65D98B]'
                    : evidence.relevance === 'Doesn’t show the reported issue'
                      ? 'border-[#F87171]/35 bg-[#F87171]/15 text-[#F87171]'
                      : 'border-[#F2BA49]/35 bg-[#F2BA49]/15 text-[#F2BA49]',
                )}
              >
                <Eye className="size-3.5" aria-hidden />
                {evidence.relevance}
              </div>

              <div
                className={cn(
                  'inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                  evidence.imageIntegrity === 'No obvious signs of alteration'
                    ? 'border-[#65D98B]/35 bg-[#65D98B]/15 text-[#65D98B]'
                    : evidence.imageIntegrity === 'Possible alteration — staff review'
                      ? 'border-[#F2BA49]/35 bg-[#F2BA49]/15 text-[#F2BA49]'
                      : 'border-[#303C32] bg-[#101713] text-[#A3ACA5]',
                )}
              >
                <ShieldCheck className="size-3.5" aria-hidden />
                {evidence.imageIntegrity}
              </div>

              {evidence.visibleObservations && (
                <p className="mt-1 leading-relaxed text-[#F5F5ED]">{evidence.visibleObservations}</p>
              )}
              {evidence.reason && (
                <p className="leading-relaxed text-[#A3ACA5]">
                  <strong className="text-[#F5F5ED]">Reason:</strong> {evidence.reason}
                </p>
              )}
              {evidence.suggestedNextStep && (
                <p className="rounded-lg border border-[#303C32] bg-[#101713] px-3 py-2 text-[11px] leading-relaxed text-[#A3ACA5]">
                  <strong className="text-[#F5F5ED]">Next step:</strong> {evidence.suggestedNextStep}
                </p>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#F2BA49]/35 bg-[#F2BA49]/15 px-2.5 py-1 text-[11px] font-semibold text-[#F2BA49]">
                Awaiting staff review
              </span>
              <p className="leading-relaxed text-[#A3ACA5]">
                No server-verified AI evidence assessment is attached to this upload. Please inspect the image directly.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom 2-column: Staff Activity Timeline & Update Status */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Staff Activity Timeline */}
        <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-5">
          <h2 className="text-sm font-bold text-[#F5F5ED]">Staff activity</h2>
          <ol className="mt-4 space-y-3.5">
            {ticket.timeline.map((ev, idx) => (
              <li key={ev.id} className="relative flex gap-3 pl-1">
                {idx < ticket.timeline.length - 1 && (
                  <span
                    aria-hidden
                    className={cn(
                      'absolute left-[11px] top-6 h-[calc(100%-6px)] w-px',
                      ev.done ? 'bg-[#65D98B]/40' : 'bg-[#303C32]',
                    )}
                  />
                )}
                <span
                  className={cn(
                    'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border',
                    ev.done
                      ? 'border-[#65D98B] bg-[#65D98B]/20 text-[#65D98B]'
                      : 'border-[#303C32] bg-[#101713] text-[#A3ACA5]',
                  )}
                >
                  {ev.done ? <Check className="size-3" aria-hidden /> : <Clock className="size-2.5" aria-hidden />}
                </span>
                <div className="min-w-0 flex-1 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={cn('font-semibold', ev.done ? 'text-[#F5F5ED]' : 'text-[#A3ACA5]')}>
                      {ev.label}
                    </span>
                    <span className="text-[11px] text-[#A3ACA5]">{formatShortDate(ev.at)}</span>
                  </div>
                  {(ev.detail || ev.actor) && (
                    <p className="mt-0.5 text-[11px] text-[#A3ACA5]">
                      {ev.actor ? `${ev.actor} · ` : ''}
                      {ev.detail}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>

          {ticket.remarks.length > 0 && (
            <div className="mt-5 border-t border-[#303C32] pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A3ACA5]">Remarks</p>
              <ul className="mt-2.5 space-y-2">
                {ticket.remarks.map((r) => (
                  <li key={r.id} className="rounded-lg border border-[#303C32] bg-[#101713] px-3 py-2 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-[#F5F5ED]">{r.author}</span>
                      <span className="text-[11px] text-[#A3ACA5]">{formatShortDate(r.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-[#A3ACA5]">{r.text}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Update Status & Student Communication */}
        <div className="flex flex-col gap-4">
          <form
            onSubmit={handleStatusSubmit}
            className="flex flex-col gap-3 rounded-xl border border-[#303C32] bg-[#19211C] p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#F5F5ED]">Update status</h2>
              {statusSavedMsg && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#65D98B]">
                  <CheckCircle2 className="size-3.5" aria-hidden />
                  {statusSavedMsg}
                </span>
              )}
            </div>

            <select
              aria-label="Complaint status"
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as Status)}
              className="h-11 rounded-[10px] border border-[#303C32] bg-[#101713] px-3 text-xs font-semibold text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
            >
              {STAFF_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <input
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="Add a note (optional)..."
              className="h-10 rounded-[10px] border border-[#303C32] bg-[#101713] px-3 text-xs text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
            />

            {statusError && (
              <p role="alert" className="text-xs text-[#F87171]">
                {statusError}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={updatingStatus}
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-[10px] bg-[#D5F64A] px-4 text-xs font-bold text-[#111714] transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {updatingStatus && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                {nextStatus === 'resolved' ? 'Continue to resolve →' : 'Update status'}
              </button>
            </div>
          </form>

          {/* Compact Remark / Request Info */}
          <form
            onSubmit={handleCommSubmit}
            className="flex flex-col gap-3 rounded-xl border border-[#303C32] bg-[#19211C] p-5"
          >
            <div className="flex items-center gap-2 border-b border-[#303C32] pb-2.5">
              <button
                type="button"
                onClick={() => setCommTab('remark')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
                  commTab === 'remark' ? 'bg-[#D5F64A]/15 text-[#D5F64A]' : 'text-[#A3ACA5] hover:text-[#F5F5ED]',
                )}
              >
                <MessageSquare className="size-3.5" aria-hidden />
                Post remark
              </button>
              <button
                type="button"
                onClick={() => setCommTab('info')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
                  commTab === 'info' ? 'bg-[#F2BA49]/15 text-[#F2BA49]' : 'text-[#A3ACA5] hover:text-[#F5F5ED]',
                )}
              >
                <HelpCircle className="size-3.5" aria-hidden />
                Request student info
              </button>
            </div>

            <div className="flex gap-2">
              <input
                value={commText}
                onChange={(e) => setCommText(e.target.value)}
                placeholder={
                  commTab === 'remark'
                    ? 'Share a field progress update...'
                    : 'Ask the student for room or access details...'
                }
                className="h-10 flex-1 rounded-[10px] border border-[#303C32] bg-[#101713] px-3 text-xs text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
              />
              <button
                type="submit"
                disabled={commBusy || !commText.trim()}
                className="inline-flex h-10 items-center justify-center rounded-[10px] border border-[#303C32] bg-[#111714] px-4 text-xs font-semibold text-[#F5F5ED] transition-colors hover:border-[#D5F64A]/60 disabled:opacity-50"
              >
                {commBusy ? 'Sending…' : 'Send'}
              </button>
            </div>
            {commError && <p className="text-xs text-[#F87171]">{commError}</p>}
          </form>
        </div>
      </div>

      {/* Collapsible AI Technician Field Guide */}
      <div className="rounded-xl border border-[#303C32] bg-[#19211C] px-5 py-3.5">
        <button
          type="button"
          onClick={() => setShowAiGuide((v) => !v)}
          className="flex w-full items-center justify-between text-xs font-semibold text-[#F5F5ED]"
        >
          <span className="inline-flex items-center gap-2">
            <Sparkles className="size-3.5 text-[#D5F64A]" aria-hidden />
            AI Technician Field Guide
          </span>
          {showAiGuide ? <ChevronUp className="size-4 text-[#A3ACA5]" /> : <ChevronDown className="size-4 text-[#A3ACA5]" />}
        </button>
        {showAiGuide && (
          <div className="mt-4">
            <ResolverPanel ticket={ticket} staffName={staffName} planState={planState} onLoadPlan={onLoadPlan} />
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {lightboxOpen && ticket.imageDataUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Evidence preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setLightboxOpen(false)}
        >
          <div className="relative max-h-[90vh] max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Close preview"
              className="absolute -right-2 -top-2 flex size-8 items-center justify-center rounded-full border border-[#303C32] bg-[#19211C] text-[#F5F5ED]"
            >
              <X className="size-4" aria-hidden />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ticket.imageDataUrl}
              alt={ticket.imageName ?? 'Evidence'}
              className="max-h-[85vh] rounded-xl border border-[#303C32] object-contain"
            />
          </div>
        </div>
      )}
    </div>
  )
}

export function StaffResolveWorkspace({
  ticket,
  onBack,
  onResolveConfirmed,
}: {
  ticket: Complaint
  onBack: () => void
  onResolveConfirmed: (note: string) => Promise<void>
}) {
  const sla = getSlaSummary(ticket)
  const [note, setNote] = useState(getResolutionNote(ticket) ?? '')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resolvedSuccess, setResolvedSuccess] = useState(false)

  async function handleConfirmResolve() {
    if (submitting) return
    setError(null)
    setSubmitting(true)
    try {
      await onResolveConfirmed(note.trim() || 'Issue repaired and verified on site.')
      setConfirmOpen(false)
      setResolvedSuccess(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark complaint resolved.')
      setConfirmOpen(false)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A3ACA5] transition-colors hover:text-[#F5F5ED]"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Resolve complaint
        </button>
        <h1 className="mt-2 text-2xl font-bold tracking-[-0.02em] text-[#F5F5ED] sm:text-3xl">
          Resolve complaint
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-2.5 text-xs">
          <span className="rounded-md border border-[#303C32] bg-[#19211C] px-2.5 py-0.5 font-mono font-semibold text-[#D5F64A]">
            {ticket.id}
          </span>
          <span className="font-semibold text-[#F5F5ED]">{ticket.title}</span>
        </div>
      </div>

      {resolvedSuccess && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#65D98B]/35 bg-[#65D98B]/12 px-4 py-3 text-xs text-[#65D98B]">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden />
            Complaint marked resolved. Student confirmation is pending.
          </div>
          <button
            type="button"
            onClick={onBack}
            className="font-bold underline underline-offset-4"
          >
            Back to ticket
          </button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.25fr_0.9fr]">
        {/* Left: Issue Context + Resolution Note */}
        <div className="flex flex-col gap-5 rounded-xl border border-[#303C32] bg-[#19211C] p-5 sm:p-6">
          <div>
            <h2 className="text-sm font-bold text-[#F5F5ED]">Issue context</h2>
            <dl className="mt-3 divide-y divide-[#303C32]/70 text-xs">
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="flex items-center gap-1.5 text-[#A3ACA5]">
                  <MapPin className="size-3.5" aria-hidden />
                  Location
                </dt>
                <dd className="text-right font-semibold text-[#F5F5ED]">{ticket.location}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-[#A3ACA5]">Priority</dt>
                <dd><StaffPriorityBadge priority={ticket.priority} /></dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="flex items-center gap-1.5 text-[#A3ACA5]">
                  <Calendar className="size-3.5" aria-hidden />
                  Reported
                </dt>
                <dd className="text-right font-medium text-[#F5F5ED]">{formatShortDate(ticket.createdAt)}</dd>
              </div>
              <div className="py-2.5">
                <dt className="text-[#A3ACA5]">Issue</dt>
                <dd className="mt-1 leading-relaxed text-[#F5F5ED]/90">{ticket.description}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-[#A3ACA5]">Current status</dt>
                <dd><StaffStatusBadge status={ticket.status} isOverdue={sla.isOverdue} /></dd>
              </div>
            </dl>
          </div>

          <div>
            <label htmlFor="resolve-note" className="block text-xs font-bold text-[#F5F5ED]">
              Resolution note <span className="text-[#F87171]">*</span>
            </label>
            <textarea
              id="resolve-note"
              rows={4}
              value={note}
              onChange={(e) => {
                setNote(e.target.value)
                if (error) setError(null)
              }}
              placeholder="Describe the repair or action taken."
              className="mt-2 w-full rounded-[10px] border border-[#303C32] bg-[#101713] p-3.5 text-sm text-[#F5F5ED] placeholder:text-[#A3ACA5]/70 outline-none focus:border-[#D5F64A]"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-[#F87171]/35 bg-[#F87171]/10 px-3 py-2 text-xs text-[#F87171]">
              {error}
            </p>
          )}
        </div>

        {/* Right: Timeline + Mark Resolved */}
        <div className="flex flex-col justify-between gap-5 rounded-xl border border-[#303C32] bg-[#19211C] p-5 sm:p-6">
          <div>
            <h2 className="text-sm font-bold text-[#F5F5ED]">Timeline</h2>
            <ol className="mt-4 space-y-4 text-xs">
              {[
                { label: 'Reported', sub: formatShortDate(ticket.createdAt), done: true },
                { label: 'Assigned', sub: `${ticket.owner} (${ticket.department})`, done: true },
                {
                  label: 'In progress',
                  sub: ticket.status === 'in_progress' || ticket.status === 'resolved' ? 'Repair in progress' : 'Ready for repair',
                  done: ticket.status === 'in_progress' || ticket.status === 'resolved',
                },
                {
                  label: 'Repair completed',
                  sub: ticket.status === 'resolved' ? 'Fix applied and tested' : 'Pending resolution note',
                  done: ticket.status === 'resolved' || resolvedSuccess,
                },
                {
                  label: 'Pending student confirmation',
                  sub:
                    ticket.verificationStatus === 'confirmed'
                      ? 'Confirmed by student'
                      : 'Awaiting confirmation from the student',
                  done: ticket.verificationStatus === 'confirmed',
                },
              ].map((step, i, arr) => (
                <li key={step.label} className="relative flex gap-3 pl-1">
                  {i < arr.length - 1 && (
                    <span
                      aria-hidden
                      className={cn(
                        'absolute left-[11px] top-6 h-[calc(100%-4px)] w-px',
                        step.done ? 'bg-[#65D98B]/40' : 'bg-[#303C32]',
                      )}
                    />
                  )}
                  <span
                    className={cn(
                      'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border',
                      step.done
                        ? 'border-[#65D98B] bg-[#65D98B]/20 text-[#65D98B]'
                        : 'border-[#303C32] bg-[#101713] text-[#A3ACA5]',
                    )}
                  >
                    {step.done ? <Check className="size-3" aria-hidden /> : <span className="size-1.5 rounded-full bg-[#303C32]" />}
                  </span>
                  <div>
                    <p className={cn('font-semibold', step.done ? 'text-[#F5F5ED]' : 'text-[#A3ACA5]')}>
                      {step.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#A3ACA5]">{step.sub}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="border-t border-[#303C32] pt-4">
            <button
              type="button"
              disabled={submitting || ticket.status === 'resolved' || resolvedSuccess}
              onClick={() => {
                if (note.trim().length < 5) {
                  setError('Please enter a brief resolution note (at least 5 characters) before marking resolved.')
                  return
                }
                setConfirmOpen(true)
              }}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#D5F64A] px-5 text-sm font-bold text-[#111714] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Marking resolved…
                </>
              ) : (
                <>
                  <Check className="size-4" aria-hidden />
                  Mark resolved
                </>
              )}
            </button>
            <p className="mt-2 text-center text-[11px] text-[#A3ACA5]">
              Student will be notified by email and in-app alert
            </p>
          </div>
        </div>
      </div>

      {/* Confirmation Dialog */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="resolve-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#303C32] bg-[#19211C] p-6 shadow-2xl">
            <h3 id="resolve-confirm-title" className="text-base font-bold text-[#F5F5ED]">
              Mark this complaint resolved?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#A3ACA5]">
              The student will be notified and can review the fix or reopen the ticket if the problem continues.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmOpen(false)}
                className="h-9 rounded-[10px] border border-[#303C32] bg-[#111714] px-4 text-xs font-semibold text-[#F5F5ED] hover:border-[#D5F64A]/40"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirmResolve()}
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#D5F64A] px-4 text-xs font-bold text-[#111714] hover:opacity-90 disabled:opacity-60"
              >
                {submitting && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                Mark resolved
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
