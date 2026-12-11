'use client'

import { ArrowRight, Calendar, Clock, MapPin, ShieldAlert, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Complaint, Priority, Status } from '@/lib/types'

export function StaffPriorityBadge({ priority }: { priority: Priority }) {
  const styles: Record<Priority, { label: string; cls: string }> = {
    critical: { label: 'Critical', cls: 'border-[#F87171]/35 bg-[#F87171]/15 text-[#F87171]' },
    high: { label: 'High', cls: 'border-[#FB923C]/35 bg-[#FB923C]/15 text-[#FB923C]' },
    medium: { label: 'Medium', cls: 'border-[#F2BA49]/35 bg-[#F2BA49]/15 text-[#F2BA49]' },
    low: { label: 'Low', cls: 'border-[#65D98B]/30 bg-[#65D98B]/12 text-[#65D98B]' },
  }
  const meta = styles[priority] ?? styles.medium
  return (
    <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold', meta.cls)}>
      {meta.label}
    </span>
  )
}

export function StaffStatusBadge({
  status,
  isOverdue = false,
}: {
  status: Status
  isOverdue?: boolean
}) {
  if (isOverdue && status !== 'resolved') {
    return (
      <span className="inline-flex items-center rounded-full border border-[#F87171]/35 bg-[#F87171]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#F87171]">
        Overdue
      </span>
    )
  }

  const styles: Record<Status, { label: string; cls: string }> = {
    submitted: { label: 'Submitted', cls: 'border-[#303C32] bg-[#19211C] text-[#A3ACA5]' },
    under_review: { label: 'Under review', cls: 'border-[#60A5FA]/35 bg-[#60A5FA]/15 text-[#93C5FD]' },
    assigned: { label: 'Assigned', cls: 'border-[#303C32] bg-[#19211C] text-[#F5F5ED]' },
    in_progress: { label: 'In progress', cls: 'border-[#D5F64A]/35 bg-[#D5F64A]/15 text-[#D5F64A]' },
    resolved: { label: 'Resolved', cls: 'border-[#65D98B]/35 bg-[#65D98B]/15 text-[#65D98B]' },
  }
  const meta = styles[status] ?? styles.assigned
  return (
    <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold', meta.cls)}>
      {meta.label}
    </span>
  )
}

export function getSlaSummary(ticket: Complaint) {
  const isOverdue = ticket.status !== 'resolved' && ticket.hoursElapsed >= ticket.slaHours
  const isApproaching =
    ticket.status !== 'resolved' && !isOverdue && ticket.hoursElapsed >= ticket.slaHours * 0.75

  const remainingHours = Math.max(0, ticket.slaHours - ticket.hoursElapsed)
  const overdueHours = Math.max(0, ticket.hoursElapsed - ticket.slaHours)

  const dueDate = new Date(new Date(ticket.createdAt).getTime() + ticket.slaHours * 3600_000)
  const dueText = Number.isNaN(dueDate.getTime())
    ? `${ticket.slaHours}h SLA`
    : dueDate.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

  const escalationText =
    ticket.escalationTier === 3
      ? 'Tier 3 · 72h Principal'
      : ticket.escalationTier === 2
        ? 'Tier 2 · 48h Admin Officer'
        : ticket.escalationTier === 1
          ? 'Tier 1 · 24h Dept Head'
          : 'No escalation'

  return {
    isOverdue,
    isApproaching,
    tone: (isOverdue ? 'overdue' : isApproaching ? 'approaching' : 'on_track') as
      | 'overdue'
      | 'approaching'
      | 'on_track',
    statusLabel: isOverdue
      ? `Overdue by ${overdueHours}h`
      : isApproaching
        ? `Due in ${remainingHours}h`
        : ticket.status === 'resolved'
          ? 'Completed'
          : `${remainingHours}h remaining`,
    dueText,
    escalationText,
  }
}

export function formatShortDate(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export function getResolutionNote(ticket: Complaint): string | undefined {
  return ticket.remarks.find((r) => r.type === 'resolution')?.text
}

export function StaffQuickPreview({
  ticket,
  onClose,
  onViewDetails,
  onResolve,
}: {
  ticket: Complaint
  onClose: () => void
  onViewDetails: (id: string) => void
  onResolve: (id: string) => void
}) {
  const sla = getSlaSummary(ticket)

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-[#303C32] bg-[#19211C] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="font-mono text-xs font-semibold text-[#D5F64A]">{ticket.id}</span>
          <h3 className="mt-1 text-base font-bold leading-snug text-[#F5F5ED]">{ticket.title}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick preview"
          className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-[#303C32] bg-[#111714] text-[#A3ACA5] transition-colors hover:text-[#F5F5ED]"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <StaffPriorityBadge priority={ticket.priority} />
        <StaffStatusBadge status={ticket.status} isOverdue={sla.isOverdue} />
        {ticket.escalationTier > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#F87171]/30 bg-[#F87171]/10 px-2 py-0.5 text-[11px] font-semibold text-[#F87171]">
            <ShieldAlert className="size-3" aria-hidden />
            Tier {ticket.escalationTier}
          </span>
        )}
      </div>

      <dl className="space-y-2.5 border-y border-[#303C32] py-3.5 text-xs">
        <div className="flex items-start justify-between gap-3">
          <dt className="flex items-center gap-1.5 text-[#A3ACA5]">
            <MapPin className="size-3.5 shrink-0" aria-hidden />
            Location
          </dt>
          <dd className="text-right font-medium text-[#F5F5ED]">{ticket.location}</dd>
        </div>
        <div className="flex items-start justify-between gap-3">
          <dt className="flex items-center gap-1.5 text-[#A3ACA5]">
            <Calendar className="size-3.5 shrink-0" aria-hidden />
            Reported
          </dt>
          <dd className="text-right font-medium text-[#F5F5ED]">{formatShortDate(ticket.createdAt)}</dd>
        </div>
        <div className="flex items-start justify-between gap-3">
          <dt className="flex items-center gap-1.5 text-[#A3ACA5]">
            <Clock className="size-3.5 shrink-0" aria-hidden />
            SLA due
          </dt>
          <dd
            className={cn(
              'text-right font-semibold',
              sla.isOverdue ? 'text-[#F87171]' : sla.isApproaching ? 'text-[#F2BA49]' : 'text-[#F5F5ED]',
            )}
          >
            {sla.dueText}
          </dd>
        </div>
      </dl>

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A3ACA5]">Description</p>
        <p className="mt-1.5 line-clamp-4 text-xs leading-relaxed text-[#F5F5ED]/90">{ticket.description}</p>
      </div>

      <div className="flex flex-col gap-2 pt-1">
        <button
          type="button"
          onClick={() => onViewDetails(ticket.id)}
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[10px] border border-[#303C32] bg-[#111714] px-4 text-xs font-semibold text-[#F5F5ED] transition-colors hover:border-[#D5F64A]/60"
        >
          View details
          <ArrowRight className="size-3.5" aria-hidden />
        </button>
        {ticket.status !== 'resolved' && (
          <button
            type="button"
            onClick={() => onResolve(ticket.id)}
            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[10px] bg-[#D5F64A] px-4 text-xs font-bold text-[#111714] transition-opacity hover:opacity-90"
          >
            Resolve complaint
          </button>
        )}
      </div>
    </div>
  )
}
