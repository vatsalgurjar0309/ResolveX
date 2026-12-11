'use client'

import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  MapPin,
  Maximize2,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Complaint, DepartmentName, StaffMember } from '@/lib/types'
import {
  formatShortDate,
  getSlaSummary,
  StaffPriorityBadge,
  StaffStatusBadge,
} from '@/components/staff/staff-ui'

export function AdminTicketDetailPanel({
  ticket,
  staffList,
  allComplaints,
  onClose,
  onReassign,
}: {
  ticket: Complaint
  staffList: StaffMember[]
  allComplaints: Complaint[]
  onClose: () => void
  onReassign: (complaintId: string, department: DepartmentName, ownerId: string, ownerName: string) => Promise<void>
}) {
  const sla = getSlaSummary(ticket)
  const [selectedStaffId, setSelectedStaffId] = useState<string>('')
  const [reassigning, setReassigning] = useState(false)
  const [reassignError, setReassignError] = useState<string | null>(null)
  const [reassignSuccess, setReassignSuccess] = useState<string | null>(null)
  const [lightboxOpen, setLightboxOpen] = useState(false)

  const eligibleStaff = staffList.filter((s) => s.active)

  useEffect(() => {
    const currentMatch = eligibleStaff.find(
      (s) => s.id === ticket.ownerId || (s.name === ticket.owner && s.department === ticket.department),
    )
    setSelectedStaffId(currentMatch?.id ?? eligibleStaff[0]?.id ?? '')
    setReassignError(null)
    setReassignSuccess(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticket.id])

  async function handleReassignSubmit() {
    if (reassigning) return
    const target = eligibleStaff.find((s) => s.id === selectedStaffId)
    if (!target) {
      setReassignError('Select an active staff member.')
      return
    }
    setReassignError(null)
    setReassignSuccess(null)
    setReassigning(true)
    try {
      await onReassign(ticket.id, target.department, target.id, target.name)
      setReassignSuccess(`Reassigned to ${target.name} (${target.department})`)
      setTimeout(() => setReassignSuccess(null), 3000)
    } catch (err) {
      setReassignError(err instanceof Error ? err.message : 'Failed to reassign complaint.')
    } finally {
      setReassigning(false)
    }
  }

  const evidence = ticket.photoEvidenceReview

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-[#303C32] bg-[#19211C] p-5 text-xs">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-[#D5F64A]">{ticket.id}</span>
            {ticket.isEmergency && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F87171]/15 px-2 py-0.5 text-[10px] font-bold text-[#F87171]">
                EMERGENCY
              </span>
            )}
          </div>
          <h3 className="mt-1 text-base font-bold leading-snug text-[#F5F5ED]">{ticket.title}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close ticket details"
          className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-[#303C32] bg-[#111714] text-[#A3ACA5] hover:text-[#F5F5ED]"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      </div>

      {/* Badges */}
      <div className="flex flex-wrap items-center gap-1.5">
        <StaffPriorityBadge priority={ticket.priority} />
        <StaffStatusBadge status={ticket.status} isOverdue={sla.isOverdue} />
        {ticket.escalationTier > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#F87171]/35 bg-[#F87171]/15 px-2 py-0.5 text-[11px] font-semibold text-[#F87171]">
            <ShieldAlert className="size-3" aria-hidden />
            {sla.escalationText}
          </span>
        )}
      </div>

      {/* Metadata */}
      <dl className="divide-y divide-[#303C32]/70 border-y border-[#303C32] py-1">
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="text-[#A3ACA5]">Department</dt>
          <dd className="font-semibold text-[#F5F5ED]">{ticket.department}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="flex items-center gap-1 text-[#A3ACA5]">
            <UserCheck className="size-3.5" aria-hidden />
            Assigned
          </dt>
          <dd className="font-semibold text-[#F5F5ED]">{ticket.owner}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="flex items-center gap-1 text-[#A3ACA5]">
            <MapPin className="size-3.5" aria-hidden />
            Location
          </dt>
          <dd className="text-right font-medium text-[#F5F5ED]">{ticket.location}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="flex items-center gap-1 text-[#A3ACA5]">
            <Calendar className="size-3.5" aria-hidden />
            Reported
          </dt>
          <dd className="font-medium text-[#F5F5ED]">{formatShortDate(ticket.createdAt)}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="flex items-center gap-1 text-[#A3ACA5]">
            <Clock className="size-3.5" aria-hidden />
            SLA
          </dt>
          <dd
            className={cn(
              'font-semibold',
              sla.isOverdue ? 'text-[#F87171]' : sla.isApproaching ? 'text-[#F2BA49]' : 'text-[#65D98B]',
            )}
          >
            {ticket.hoursElapsed}h / {ticket.slaHours}h · {sla.statusLabel}
          </dd>
        </div>
        {ticket.submittedBy && (
          <div className="flex items-center justify-between gap-3 py-2">
            <dt className="text-[#A3ACA5]">Reporter</dt>
            <dd className="font-medium text-[#F5F5ED]">
              {ticket.submittedBy}
              {ticket.studentRollNo ? ` (${ticket.studentRollNo})` : ''}
            </dd>
          </div>
        )}
      </dl>

      {/* Description */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A3ACA5]">Description</p>
        <p className="mt-1.5 leading-relaxed text-[#F5F5ED]/90">{ticket.description}</p>
      </div>

      {ticket.reopenReason && (
        <div className="flex items-start gap-2 rounded-lg border border-[#F87171]/35 bg-[#F87171]/10 p-2.5 text-[#F87171]">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">Reopened by student</p>
            <p className="mt-0.5 text-[#F5F5ED]/90">{ticket.reopenReason}</p>
          </div>
        </div>
      )}

      {/* Photo Evidence + AI Review */}
      {ticket.imageDataUrl && (
        <div className="space-y-2 rounded-lg border border-[#303C32] bg-[#101713] p-3">
          <div className="relative overflow-hidden rounded-md border border-[#303C32]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ticket.imageDataUrl}
              alt={ticket.imageName ?? 'Attached evidence'}
              className="max-h-36 w-full object-cover"
            />
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label="Enlarge evidence photo"
              className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded bg-[#111714]/85 px-2 py-0.5 text-[10px] font-semibold text-[#F5F5ED]"
            >
              <Maximize2 className="size-3" aria-hidden />
              Zoom
            </button>
          </div>
          {evidence?.status === 'verified' ? (
            <div className="space-y-1 text-[11px]">
              <div className="flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#65D98B]/15 px-2 py-0.5 font-semibold text-[#65D98B]">
                  <Eye className="size-3" aria-hidden />
                  {evidence.relevance}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#19211C] px-2 py-0.5 font-semibold text-[#A3ACA5]">
                  <ShieldCheck className="size-3" aria-hidden />
                  {evidence.imageIntegrity}
                </span>
              </div>
              <p className="text-[#A3ACA5]">{evidence.reason || evidence.visibleObservations}</p>
            </div>
          ) : (
            <p className="text-[11px] font-semibold text-[#F2BA49]">Awaiting staff review</p>
          )}
        </div>
      )}

      {/* Reassign Ticket */}
      {ticket.status !== 'resolved' && (
        <div className="rounded-lg border border-[#303C32] bg-[#101713] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A3ACA5]">Reassign ticket</p>
          <div className="mt-2 flex flex-col gap-2">
            <select
              aria-label={`Select staff member for ${ticket.id}`}
              value={selectedStaffId}
              onChange={(e) => setSelectedStaffId(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#303C32] bg-[#19211C] px-2.5 text-xs font-medium text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
            >
              {eligibleStaff.map((s) => {
                const activeWorkload = allComplaints.filter(
                  (c) => c.status !== 'resolved' && (c.ownerId === s.id || c.owner === s.name),
                ).length
                return (
                  <option key={s.id} value={s.id}>
                    {s.name} · {s.department} ({activeWorkload} open)
                  </option>
                )
              })}
            </select>
            <button
              type="button"
              disabled={reassigning || !selectedStaffId}
              onClick={() => void handleReassignSubmit()}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#D5F64A] px-3 text-xs font-bold text-[#111714] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {reassigning && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
              Reassign
            </button>
          </div>
          {reassignError && <p className="mt-2 text-[11px] text-[#F87171]">{reassignError}</p>}
          {reassignSuccess && (
            <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#65D98B]">
              <CheckCircle2 className="size-3" aria-hidden />
              {reassignSuccess}
            </p>
          )}
        </div>
      )}

      {/* Activity History */}
      {ticket.timeline.length > 0 && (
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#A3ACA5]">Activity history</p>
          <ol className="space-y-2">
            {ticket.timeline.slice(0, 6).map((ev) => (
              <li key={ev.id} className="flex items-start gap-2 text-[11px]">
                <span
                  className={cn(
                    'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border',
                    ev.done
                      ? 'border-[#65D98B] bg-[#65D98B]/20 text-[#65D98B]'
                      : 'border-[#303C32] bg-[#101713] text-[#A3ACA5]',
                  )}
                >
                  {ev.done ? <Check className="size-2.5" aria-hidden /> : <span className="size-1 rounded-full bg-[#303C32]" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn('font-semibold', ev.done ? 'text-[#F5F5ED]' : 'text-[#A3ACA5]')}>
                      {ev.label}
                    </span>
                    <span className="shrink-0 text-[10px] text-[#A3ACA5]">{formatShortDate(ev.at)}</span>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {lightboxOpen && ticket.imageDataUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Evidence preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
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
