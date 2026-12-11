'use client'

import { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Maximize2,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { PhotoEvidenceAnalysis } from '@/lib/types'

export type SharedEvidenceState =
  | { status: 'idle' }
  | { status: 'checking'; signature?: string }
  | { status: 'ready'; signature?: string; review: PhotoEvidenceAnalysis; token?: string }
  | { status: 'error'; signature?: string; message?: string }

export function SharedEvidenceReview({
  imageDataUrl,
  imageName,
  imageSizeBytes,
  evidenceState,
  variant = 'split',
  onReplace,
  onRemove,
  onRetry,
  onContinue,
  continueLabel = 'Continue',
  requireTextHint,
}: {
  imageDataUrl: string
  imageName?: string
  imageSizeBytes?: number
  evidenceState: SharedEvidenceState
  variant?: 'split' | 'compact'
  onReplace?: () => void
  onRemove?: () => void
  onRetry?: () => void
  onContinue?: () => void
  continueLabel?: string
  requireTextHint?: string
}) {
  const [enlarged, setEnlarged] = useState(false)

  const renderStatusBlock = () => {
    if (requireTextHint) {
      return (
        <div className="rounded-xl border border-[#303C32] bg-[#111714] p-3 text-xs text-[#A3ACA5]">
          {requireTextHint}
        </div>
      )
    }

    if (evidenceState.status === 'checking' || evidenceState.status === 'idle') {
      return (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#303C32] bg-[#111714] px-3.5 py-3 text-xs text-[#F5F5ED]">
          <Loader2 className="size-4 shrink-0 animate-spin text-[#D5F64A]" aria-hidden />
          <span>Checking photo evidence…</span>
        </div>
      )
    }

    if (evidenceState.status === 'error') {
      return (
        <div className="space-y-2 rounded-xl border border-[#303C32] bg-[#111714] p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#F5F5ED]">
              <Clock className="size-3.5 text-[#A3ACA5]" aria-hidden />
              Awaiting staff review.
            </span>
            <span className="rounded-full border border-[#303C32] bg-[#19211C] px-2 py-0.5 text-[10px] text-[#A3ACA5]">
              Unavailable
            </span>
          </div>
          <p className="leading-relaxed text-[#A3ACA5]">
            {evidenceState.message || 'AI photo review is unavailable. Your photo will be sent to staff when you submit.'}
          </p>
        </div>
      )
    }

    const { review } = evidenceState
    const isRelevant = review.relevance === 'Supports the report'
    const isUnrelated = review.relevance === 'Doesn’t show the reported issue'
    const hasIntegrityWarning = review.imageIntegrity === 'Possible alteration — staff review'

    const relevanceBadge = isRelevant
      ? {
          label: 'Relevant evidence.',
          cls: 'border-[#65D98B]/35 bg-[#65D98B]/15 text-[#65D98B]',
          icon: CheckCircle2,
        }
      : isUnrelated
        ? {
            label: 'Image may be unrelated.',
            cls: 'border-[#F2BA49]/35 bg-[#F2BA49]/15 text-[#F2BA49]',
            icon: AlertTriangle,
          }
        : {
            label: 'Unable to confirm relevance.',
            cls: 'border-[#F2BA49]/35 bg-[#F2BA49]/15 text-[#F2BA49]',
            icon: Info,
          }

    const RelIcon = relevanceBadge.icon

    return (
      <div className="space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold',
              relevanceBadge.cls,
            )}
          >
            <RelIcon className="size-3.5" aria-hidden />
            {relevanceBadge.label}
          </span>

          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium',
              hasIntegrityWarning
                ? 'border-[#F2BA49]/35 bg-[#F2BA49]/12 text-[#F2BA49]'
                : 'border-[#303C32] bg-[#111714] text-[#A3ACA5]',
            )}
          >
            {hasIntegrityWarning && <ShieldAlert className="size-3" aria-hidden />}
            {review.imageIntegrity}
          </span>
        </div>

        {review.visibleObservations && (
          <div className="rounded-xl border border-[#303C32] bg-[#111714] p-3">
            <p className="text-[11px] font-semibold text-[#A3ACA5]">Visible observations</p>
            <p className="mt-1 leading-relaxed text-[#F5F5ED]">{review.visibleObservations}</p>
          </div>
        )}

        <p className="leading-relaxed text-[#F5F5ED]">
          <span className="font-semibold text-[#A3ACA5]">Assessment: </span>
          {review.reason}
        </p>

        {review.suggestedNextStep && (
          <p className="rounded-xl border border-[#303C32]/80 bg-[#111714]/80 px-3 py-2 text-[11px] leading-relaxed text-[#A3ACA5]">
            <strong className="text-[#F5F5ED]">Suggestion: </strong>
            {review.suggestedNextStep}
          </p>
        )}

        {hasIntegrityWarning && (
          <p className="text-[11px] text-[#F2BA49]">
            Possible integrity indicators flagged for staff review. Your complaint can still be submitted.
          </p>
        )}
      </div>
    )
  }

  const actionsRow = (
    <div className="flex flex-wrap items-center gap-2 pt-1">
      {onReplace && (
        <button
          type="button"
          onClick={onReplace}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#303C32] bg-[#111714] px-3 text-xs font-medium text-[#F5F5ED] transition-colors duration-150 hover:border-[#D5F64A]/60"
        >
          <Upload className="size-3.5" aria-hidden />
          Replace
        </button>
      )}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#F87171]/30 bg-[#F87171]/10 px-3 text-xs font-medium text-[#F87171] transition-colors duration-150 hover:bg-[#F87171]/20"
        >
          <Trash2 className="size-3.5" aria-hidden />
          Remove
        </button>
      )}
      {onRetry && evidenceState.status === 'error' && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#303C32] bg-[#111714] px-3 text-xs font-semibold text-[#D5F64A] transition-colors duration-150 hover:border-[#D5F64A]"
        >
          <RefreshCw className="size-3.5" aria-hidden />
          Retry
        </button>
      )}
      {onContinue && (
        <button
          type="button"
          onClick={onContinue}
          className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#D5F64A] px-4 text-xs font-semibold text-[#111714] transition-opacity duration-150 hover:opacity-90"
        >
          {continueLabel}
        </button>
      )}
    </div>
  )

  return (
    <>
      <div className="rounded-2xl border border-[#303C32] bg-[#19211C] p-4 transition-all duration-200">
        {variant === 'split' ? (
          <div className="grid items-start gap-4 md:grid-cols-[1.05fr_1.35fr]">
            {/* Left: Preview + Metadata */}
            <div className="space-y-2">
              <div className="relative overflow-hidden rounded-xl border border-[#303C32] bg-[#111714]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageDataUrl}
                  alt={imageName ?? 'Uploaded evidence'}
                  className="max-h-56 w-full object-contain"
                />
                {evidenceState.status === 'checking' && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 animate-pulse bg-gradient-to-r from-transparent via-[#D5F64A] to-transparent"
                  />
                )}
                <button
                  type="button"
                  onClick={() => setEnlarged(true)}
                  aria-label="Enlarge uploaded photo"
                  className="absolute right-2 bottom-2 flex size-8 items-center justify-center rounded-lg border border-[#303C32] bg-[#111714]/85 text-[#F5F5ED] backdrop-blur-xs hover:border-[#D5F64A]"
                >
                  <Maximize2 className="size-3.5" aria-hidden />
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 px-0.5 text-[11px] text-[#A3ACA5]">
                <span className="truncate font-medium text-[#F5F5ED]">{imageName ?? 'Attached photo'}</span>
                {imageSizeBytes && <span className="shrink-0 font-mono">{Math.round(imageSizeBytes / 1024)} KB</span>}
              </div>
            </div>

            {/* Right: Evidence Review */}
            <div className="flex flex-col gap-3">
              <h4 className="text-sm font-bold text-[#F5F5ED]">Evidence review</h4>
              {renderStatusBlock()}
              {(onReplace || onRemove || onRetry || onContinue) && actionsRow}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <div className="relative size-14 shrink-0 overflow-hidden rounded-xl border border-[#303C32] bg-[#111714]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageDataUrl}
                  alt={imageName ?? 'Uploaded evidence'}
                  className="size-full object-cover"
                />
                {evidenceState.status === 'checking' && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 animate-pulse bg-[#D5F64A]"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#F5F5ED]">{imageName ?? 'Attached photo'}</p>
                <p className="text-[11px] text-[#A3ACA5]">
                  {imageSizeBytes ? `${Math.round(imageSizeBytes / 1024)} KB` : 'Photo attached'}
                </p>
              </div>
            </div>
            {renderStatusBlock()}
            {(onReplace || onRemove || onRetry || onContinue) && actionsRow}
          </div>
        )}
      </div>

      {/* Lightbox Modal for Enlarged Preview */}
      {enlarged && (
        <div
          role="dialog"
          aria-label="Enlarged evidence photo"
          onClick={() => setEnlarged(false)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={() => setEnlarged(false)}
            aria-label="Close enlarged image"
            className="absolute top-4 right-4 flex size-10 items-center justify-center rounded-full border border-[#303C32] bg-[#19211C] text-[#F5F5ED]"
          >
            <X className="size-5" aria-hidden />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageDataUrl}
            alt={imageName ?? 'Enlarged evidence'}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85dvh] max-w-[92vw] rounded-2xl border border-[#303C32] object-contain"
          />
        </div>
      )}
    </>
  )
}
