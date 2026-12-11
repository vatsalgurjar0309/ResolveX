'use client'

import { useState } from 'react'
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Loader2,
  MapPin,
  PencilLine,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react'
import { cn } from '@/lib/utils'

export function SharedComplaintConfirmation({
  title,
  description,
  locationVerified = true,
  buildingAndRoom,
  department,
  assigneeLabel,
  priority,
  eta,
  evidenceStatusLabel,
  evidenceReady = false,
  aiSummary,
  confidence,
  similarReportsCount,
  submitting = false,
  submitButtonLabel = 'Confirm and send',
  error,
  onBack,
  onEdit,
  onConfirm,
}: {
  title: string
  description?: string
  locationVerified?: boolean
  buildingAndRoom: string
  department: string
  assigneeLabel: string
  priority: string
  eta: string
  evidenceStatusLabel?: string
  evidenceReady?: boolean
  aiSummary?: string
  confidence?: number
  similarReportsCount?: number
  submitting?: boolean
  submitButtonLabel?: string
  error?: string | null
  onBack?: () => void
  onEdit?: () => void
  onConfirm: () => void
}) {
  const [showReasoning, setShowReasoning] = useState(false)

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-[#303C32] bg-[#19211C] p-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#303C32] pb-3.5">
        <div>
          <h3 className="text-base font-bold text-[#F5F5ED]">Review &amp; confirm complaint</h3>
          <p className="mt-0.5 text-xs text-[#A3ACA5]">Confirm the details below before submitting.</p>
        </div>
        {locationVerified && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#65D98B]/35 bg-[#65D98B]/15 px-2.5 py-1 text-[11px] font-semibold text-[#65D98B]">
            <ShieldCheck className="size-3.5" aria-hidden />
            Campus verified
          </span>
        )}
      </div>

      <dl className="divide-y divide-[#303C32]/70 text-xs sm:text-sm">
        <div className="flex items-start justify-between gap-4 py-2.5">
          <dt className="flex items-center gap-1.5 text-xs text-[#A3ACA5]">
            <FileText className="size-3.5 shrink-0" aria-hidden />
            Issue
          </dt>
          <dd className="text-right font-semibold text-[#F5F5ED]">{title}</dd>
        </div>
        {description && description.trim() !== title.trim() && (
          <div className="py-2.5">
            <dt className="text-xs text-[#A3ACA5]">Description</dt>
            <dd className="mt-1 text-xs leading-relaxed text-[#F5F5ED]/90">{description}</dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="flex items-center gap-1.5 text-xs text-[#A3ACA5]">
            <MapPin className="size-3.5 shrink-0" aria-hidden />
            Building &amp; room
          </dt>
          <dd className="text-right font-semibold text-[#F5F5ED]">{buildingAndRoom}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="text-xs text-[#A3ACA5]">Department</dt>
          <dd className="text-right font-semibold text-[#D5F64A]">{department}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="flex items-center gap-1.5 text-xs text-[#A3ACA5]">
            <UserCheck className="size-3.5 shrink-0" aria-hidden />
            Assigned to
          </dt>
          <dd className="text-right font-semibold text-[#F5F5ED]">{assigneeLabel}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="text-xs text-[#A3ACA5]">AI priority</dt>
          <dd className="text-right font-semibold capitalize text-[#F2BA49]">{priority}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="flex items-center gap-1.5 text-xs text-[#A3ACA5]">
            <Clock className="size-3.5 shrink-0" aria-hidden />
            Estimated time
          </dt>
          <dd className="text-right font-semibold text-[#F5F5ED]">{eta}</dd>
        </div>
        {evidenceStatusLabel && (
          <div className="flex items-center justify-between gap-4 py-2.5">
            <dt className="flex items-center gap-1.5 text-xs text-[#A3ACA5]">
              <Camera className="size-3.5 shrink-0" aria-hidden />
              Photo evidence
            </dt>
            <dd className={cn('text-right text-xs font-semibold', evidenceReady ? 'text-[#65D98B]' : 'text-[#A3ACA5]')}>
              {evidenceStatusLabel}
            </dd>
          </div>
        )}
      </dl>

      {aiSummary && (
        <div className="border-t border-[#303C32] pt-2.5">
          <button
            type="button"
            onClick={() => setShowReasoning((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D5F64A] hover:underline"
          >
            <Sparkles className="size-3.5" aria-hidden />
            {showReasoning ? 'Hide AI reasoning' : 'View AI reasoning'}
            {showReasoning ? <ChevronUp className="size-3.5" aria-hidden /> : <ChevronDown className="size-3.5" aria-hidden />}
          </button>
          {showReasoning && (
            <div className="mt-2.5 space-y-1 rounded-xl border border-[#303C32] bg-[#111714] p-3 text-xs text-[#A3ACA5]">
              <p className="leading-relaxed text-[#F5F5ED]">{aiSummary}</p>
              {(typeof confidence === 'number' || typeof similarReportsCount === 'number') && (
                <p className="font-mono text-[11px]">
                  {typeof confidence === 'number' ? `Confidence ${Math.round(confidence * 100)}%` : ''}
                  {typeof confidence === 'number' && typeof similarReportsCount === 'number' ? ' · ' : ''}
                  {typeof similarReportsCount === 'number' ? `Similar cases: ${similarReportsCount}` : ''}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3.5 py-2 text-xs text-[#F87171]">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#303C32] pt-3">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              type="button"
              disabled={submitting}
              onClick={onBack}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#303C32] bg-[#111714] px-3.5 text-xs font-semibold text-[#F5F5ED] disabled:opacity-50"
            >
              <ArrowLeft className="size-3.5" aria-hidden />
              Back
            </button>
          )}
          {onEdit && (
            <button
              type="button"
              disabled={submitting}
              onClick={onEdit}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#303C32] bg-[#111714] px-3.5 text-xs font-semibold text-[#D5F64A] disabled:opacity-50"
            >
              <PencilLine className="size-3.5" aria-hidden />
              Edit details
            </button>
          )}
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={onConfirm}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#D5F64A] px-5 text-xs font-bold text-[#111714] transition-opacity hover:opacity-90 disabled:opacity-60 sm:text-sm"
        >
          {submitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" strokeWidth={2.5} aria-hidden />}
          {submitButtonLabel}
        </button>
      </div>
    </div>
  )
}

export function SharedComplaintSuccess({
  ticketId,
  department,
  assigneeLabel,
  status = 'Assigned',
  onTrack,
  onSecondary,
  secondaryLabel = 'New report',
}: {
  ticketId: string
  department: string
  assigneeLabel: string
  status?: string
  onTrack: () => void
  onSecondary?: () => void
  secondaryLabel?: string
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-[#303C32] bg-[#19211C] p-6 text-center animate-in fade-in zoom-in-95 duration-200">
      <div className="flex size-14 items-center justify-center rounded-full bg-[#65D98B]/15 text-[#65D98B]">
        <CheckCircle2 className="size-7" aria-hidden />
      </div>
      <h3 className="mt-4 text-xl font-bold text-[#F5F5ED]">Complaint submitted.</h3>
      <p className="mt-1 font-mono text-xs font-semibold text-[#D5F64A]">Ticket #{ticketId}</p>

      <dl className="mt-5 w-full space-y-2 rounded-xl border border-[#303C32] bg-[#111714] p-3.5 text-left text-xs">
        <div className="flex justify-between gap-2">
          <dt className="text-[#A3ACA5]">Department</dt>
          <dd className="font-semibold text-[#F5F5ED]">{department}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[#A3ACA5]">Assigned to</dt>
          <dd className="font-semibold text-[#F5F5ED]">{assigneeLabel}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[#A3ACA5]">Status</dt>
          <dd className="font-semibold capitalize text-[#65D98B]">{status}</dd>
        </div>
      </dl>

      <div className="mt-5 flex w-full flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={onTrack}
          className="h-10 flex-1 rounded-xl bg-[#D5F64A] px-4 text-xs font-bold text-[#111714] hover:opacity-90"
        >
          Track complaint
        </button>
        {onSecondary && (
          <button
            type="button"
            onClick={onSecondary}
            className="h-10 flex-1 rounded-xl border border-[#303C32] bg-[#111714] px-4 text-xs font-semibold text-[#F5F5ED]"
          >
            {secondaryLabel}
          </button>
        )}
      </div>
    </div>
  )
}
