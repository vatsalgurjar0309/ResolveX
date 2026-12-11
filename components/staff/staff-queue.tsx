'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  Inbox,
  MapPin,
  RotateCcw,
  Search,
  Star,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCampus } from '@/lib/store'
import { priorityMeta, type Complaint, type Priority, type Status } from '@/lib/types'
import { SupabaseGate } from '@/components/supabase-gate'
import type { PlanState } from '@/components/staff/resolver-panel'
import { StaffShell, type StaffSection } from '@/components/staff/staff-shell'
import {
  formatShortDate,
  getResolutionNote,
  getSlaSummary,
  StaffPriorityBadge,
  StaffQuickPreview,
  StaffStatusBadge,
} from '@/components/staff/staff-ui'
import { StaffResolveWorkspace, StaffTicketDetailsView } from '@/components/staff/staff-ticket-views'

export function StaffQueue({ initialTicketId }: { initialTicketId?: string }) {
  const {
    complaints,
    notifications,
    currentUser,
    accounts,
    acceptComplaint,
    updateComplaintStatus,
    addComplaintRemark,
    requestComplaintInfo,
    markNotificationRead,
    markAllNotificationsRead,
  } = useCampus()

  const activeStaff = currentUser?.role === 'staff' ? currentUser : accounts.find((a) => a.role === 'staff')
  const staffName = activeStaff?.name ?? 'Department Staff'
  const staffDepartment = activeStaff?.department ?? 'Campus Operations'

  const [section, setSection] = useState<StaffSection>(initialTicketId ? 'details' : 'overview')
  const [returnSection, setReturnSection] = useState<'overview' | 'tickets' | 'resolved'>('tickets')
  const [selectedId, setSelectedId] = useState<string>(initialTicketId ?? '')
  const [previewId, setPreviewId] = useState<string>('')
  const [plans, setPlans] = useState<Record<string, PlanState>>({})

  // Assigned tickets filters
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<Status | 'all'>('all')
  const [priorityFilter, setPriorityFilter] = useState<Priority | 'all'>('all')
  const [slaFilter, setSlaFilter] = useState<'all' | 'due_soon' | 'overdue'>('all')

  // Resolved view filters
  const [resolvedSearch, setResolvedSearch] = useState('')
  const [verificationFilter, setVerificationFilter] = useState<'all' | 'confirmed' | 'pending'>('all')

  const openTickets = useMemo(() => complaints.filter((c) => c.status !== 'resolved'), [complaints])
  const resolvedTickets = useMemo(() => complaints.filter((c) => c.status === 'resolved'), [complaints])

  const prioritizedTickets = useMemo(() => {
    return [...openTickets].sort((a, b) => {
      if (a.escalationTier !== b.escalationTier) return b.escalationTier - a.escalationTier
      if (a.isEmergency !== b.isEmergency) return a.isEmergency ? -1 : 1
      const pDiff = priorityMeta[a.priority].rank - priorityMeta[b.priority].rank
      if (pDiff !== 0) return pDiff
      return (a.slaHours - a.hoursElapsed) - (b.slaHours - b.hoursElapsed)
    })
  }, [openTickets])

  const inProgressCount = useMemo(
    () => openTickets.filter((t) => t.status === 'in_progress').length,
    [openTickets],
  )

  const dueTodayCount = useMemo(
    () =>
      openTickets.filter(
        (t) => t.hoursElapsed >= t.slaHours * 0.75 || t.slaHours - t.hoursElapsed <= 24,
      ).length,
    [openTickets],
  )

  const overdueCount = useMemo(
    () => openTickets.filter((t) => t.hoursElapsed >= t.slaHours).length,
    [openTickets],
  )

  const staffNotifications = useMemo(
    () =>
      notifications.filter(
        (n) =>
          n.recipientRole === 'staff' &&
          (!n.recipientId || !activeStaff?.id || n.recipientId === activeStaff.id),
      ),
    [notifications, activeStaff?.id],
  )

  const unreadCount = useMemo(() => staffNotifications.filter((n) => !n.read).length, [staffNotifications])

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return prioritizedTickets.filter((t) => {
      if (q) {
        const hay = `${t.id} ${t.title} ${t.location} ${t.building} ${t.department}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (statusFilter !== 'all' && t.status !== statusFilter) return false
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false
      if (slaFilter === 'overdue' && t.hoursElapsed < t.slaHours) return false
      if (slaFilter === 'due_soon' && t.hoursElapsed < t.slaHours * 0.75) return false
      return true
    })
  }, [prioritizedTickets, searchQuery, statusFilter, priorityFilter, slaFilter])

  const hasActiveTicketFilters =
    Boolean(searchQuery.trim()) || statusFilter !== 'all' || priorityFilter !== 'all' || slaFilter !== 'all'

  const filteredResolved = useMemo(() => {
    const q = resolvedSearch.trim().toLowerCase()
    return resolvedTickets.filter((t) => {
      if (q) {
        const resNote = getResolutionNote(t) ?? ''
        const hay = `${t.id} ${t.title} ${t.location} ${resNote}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (verificationFilter === 'confirmed' && t.verificationStatus !== 'confirmed') return false
      if (verificationFilter === 'pending' && t.verificationStatus === 'confirmed') return false
      return true
    })
  }, [resolvedTickets, resolvedSearch, verificationFilter])

  const activeTicket = useMemo(() => {
    if (selectedId) {
      const found = complaints.find((c) => c.id === selectedId)
      if (found) return found
    }
    return prioritizedTickets[0] ?? resolvedTickets[0]
  }, [complaints, prioritizedTickets, resolvedTickets, selectedId])

  const previewTicket = useMemo(
    () => (previewId ? complaints.find((c) => c.id === previewId) : undefined),
    [complaints, previewId],
  )

  const loadPlan = useCallback(async (t: Complaint) => {
    setPlans((p) => ({ ...p, [t.id]: { status: 'loading' } }))
    try {
      const res = await fetch('/api/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: t.id,
          title: t.title,
          description: t.description,
          location: t.location,
          category: t.category,
          department: t.department,
          priority: t.priority,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Could not draft fix plan.')
      setPlans((p) => ({ ...p, [t.id]: { status: 'ready', plan: data } }))
    } catch (err) {
      setPlans((p) => ({
        ...p,
        [t.id]: { status: 'error', message: err instanceof Error ? err.message : 'Error loading plan.' },
      }))
    }
  }, [])

  useEffect(() => {
    if (section === 'details' && activeTicket && !plans[activeTicket.id]) {
      void loadPlan(activeTicket)
    }
  }, [section, activeTicket, plans, loadPlan])

  function openTicketDetails(id: string, from?: 'overview' | 'tickets' | 'resolved') {
    if (from) setReturnSection(from)
    setSelectedId(id)
    setPreviewId('')
    setSection('details')
  }

  function openResolveWorkspace(id: string) {
    setSelectedId(id)
    setPreviewId('')
    setSection('resolve')
  }

  function resetTicketFilters() {
    setSearchQuery('')
    setStatusFilter('all')
    setPriorityFilter('all')
    setSlaFilter('all')
  }

  const pageTitleMap: Record<StaffSection, string> = {
    overview: 'Overview',
    tickets: 'Assigned tickets',
    updates: 'Updates',
    resolved: 'Resolved complaints',
    details: 'Ticket details',
    resolve: 'Resolve complaint',
  }

  return (
    <StaffShell
      activeSection={section}
      pageTitle={pageTitleMap[section]}
      assignedCount={openTickets.length}
      unreadCount={unreadCount}
      resolvedCount={resolvedTickets.length}
      onNavigate={(next) => {
        setPreviewId('')
        setSection(next)
      }}
      onSelectTicket={(id) => openTicketDetails(id, section === 'resolved' ? 'resolved' : 'tickets')}
    >
      <SupabaseGate>
        {/* 1. OVERVIEW */}
        {section === 'overview' && (
          <div className="flex flex-col gap-7">
            <div>
              <h1 className="text-[1.85rem] font-bold tracking-[-0.025em] text-[#F5F5ED] sm:text-[2.2rem]">
                Your work
              </h1>
              <p className="mt-1 text-xs font-medium text-[#A3ACA5] sm:text-sm">
                {staffDepartment} · Acropolis Institute
              </p>
            </div>

            {/* Compact 4-Stat Row */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs font-medium text-[#A3ACA5]">
                  <ClipboardList className="size-4 text-[#D5F64A]" aria-hidden />
                  Assigned
                </div>
                <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#F5F5ED] sm:text-3xl">
                  {openTickets.length}
                </p>
              </div>

              <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs font-medium text-[#A3ACA5]">
                  <Clock className="size-4 text-[#65D98B]" aria-hidden />
                  In progress
                </div>
                <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#F5F5ED] sm:text-3xl">
                  {inProgressCount}
                </p>
              </div>

              <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs font-medium text-[#A3ACA5]">
                  <CalendarClock
                    className={cn('size-4', overdueCount > 0 ? 'text-[#F87171]' : 'text-[#F2BA49]')}
                    aria-hidden
                  />
                  Due today
                </div>
                <p
                  className={cn(
                    'mt-2.5 text-2xl font-bold tabular-nums sm:text-3xl',
                    overdueCount > 0 ? 'text-[#F87171]' : dueTodayCount > 0 ? 'text-[#F2BA49]' : 'text-[#F5F5ED]',
                  )}
                >
                  {dueTodayCount}
                </p>
              </div>

              <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs font-medium text-[#A3ACA5]">
                  <CheckCircle2 className="size-4 text-[#65D98B]" aria-hidden />
                  Resolved
                </div>
                <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#F5F5ED] sm:text-3xl">
                  {resolvedTickets.length}
                </p>
              </div>
            </div>

            {/* Prioritized Work Queue */}
            <section aria-labelledby="prioritized-work-heading" className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h2 id="prioritized-work-heading" className="text-lg font-bold text-[#F5F5ED]">
                  Prioritized work ({prioritizedTickets.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setSection('tickets')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#D5F64A] hover:underline"
                >
                  View all
                  <ArrowRight className="size-3.5" aria-hidden />
                </button>
              </div>

              {prioritizedTickets.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-[#303C32] bg-[#19211C] px-6 py-12 text-center">
                  <Inbox className="size-6 text-[#A3ACA5]" aria-hidden />
                  <p className="mt-2.5 text-sm font-semibold text-[#F5F5ED]">No assigned complaints.</p>
                  <p className="mt-1 text-xs text-[#A3ACA5]">New complaints routed to your department will appear here.</p>
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden overflow-x-auto rounded-xl border border-[#303C32] bg-[#19211C] md:block">
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-[#303C32] text-xs font-medium text-[#A3ACA5]">
                          <th className="px-4 py-3">Ticket</th>
                          <th className="px-4 py-3">Issue</th>
                          <th className="px-4 py-3">Location</th>
                          <th className="px-4 py-3">Priority</th>
                          <th className="px-4 py-3">SLA due</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#303C32]/70">
                        {prioritizedTickets.slice(0, 6).map((t) => {
                          const sla = getSlaSummary(t)
                          return (
                            <tr
                              key={t.id}
                              onClick={() => openTicketDetails(t.id, 'overview')}
                              className="cursor-pointer transition-colors duration-150 hover:bg-[#111714]/70"
                            >
                              <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-[#D5F64A]">
                                {t.id}
                              </td>
                              <td className="max-w-[260px] truncate px-4 py-3.5 font-semibold text-[#F5F5ED]">
                                {t.title}
                              </td>
                              <td className="max-w-[180px] truncate px-4 py-3.5 text-[#A3ACA5]">
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="size-3 shrink-0" aria-hidden />
                                  {t.location}
                                </span>
                              </td>
                              <td className="px-4 py-3.5">
                                <StaffPriorityBadge priority={t.priority} />
                              </td>
                              <td
                                className={cn(
                                  'whitespace-nowrap px-4 py-3.5 text-xs font-medium',
                                  sla.isOverdue
                                    ? 'text-[#F87171]'
                                    : sla.isApproaching
                                      ? 'text-[#F2BA49]'
                                      : 'text-[#A3ACA5]',
                                )}
                              >
                                {sla.dueText}
                              </td>
                              <td className="px-4 py-3.5">
                                <StaffStatusBadge status={t.status} isOverdue={sla.isOverdue} />
                              </td>
                              <td className="px-4 py-3.5 text-right">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    openTicketDetails(t.id, 'overview')
                                  }}
                                  className="rounded-lg border border-[#303C32] bg-[#111714] px-2.5 py-1 text-xs font-semibold text-[#F5F5ED] hover:border-[#D5F64A]/60"
                                >
                                  Open
                                </button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="flex flex-col gap-2.5 md:hidden">
                    {prioritizedTickets.slice(0, 6).map((t) => {
                      const sla = getSlaSummary(t)
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => openTicketDetails(t.id, 'overview')}
                          className="flex flex-col gap-2 rounded-xl border border-[#303C32] bg-[#19211C] p-4 text-left"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-[#D5F64A]">{t.id}</span>
                            <div className="flex items-center gap-1.5">
                              <StaffPriorityBadge priority={t.priority} />
                              <StaffStatusBadge status={t.status} isOverdue={sla.isOverdue} />
                            </div>
                          </div>
                          <p className="text-sm font-semibold text-[#F5F5ED]">{t.title}</p>
                          <div className="flex items-center justify-between text-xs text-[#A3ACA5]">
                            <span className="truncate">{t.location}</span>
                            <span className={sla.isOverdue ? 'text-[#F87171]' : ''}>{sla.dueText}</span>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </>
              )}
            </section>

            {/* Recent Updates */}
            <section aria-labelledby="recent-updates-heading" className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h2 id="recent-updates-heading" className="text-base font-bold text-[#F5F5ED]">
                  Recent updates
                </h2>
                <button
                  type="button"
                  onClick={() => setSection('updates')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#D5F64A] hover:underline"
                >
                  View all
                  <ArrowRight className="size-3.5" aria-hidden />
                </button>
              </div>
              <div className="divide-y divide-[#303C32]/70 rounded-xl border border-[#303C32] bg-[#19211C]">
                {staffNotifications.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-[#A3ACA5]">No recent staff updates.</p>
                ) : (
                  staffNotifications.slice(0, 4).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        void markNotificationRead(n.id)
                        if (n.complaintId) openTicketDetails(n.complaintId, 'overview')
                      }}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs transition-colors hover:bg-[#111714]/60"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            'size-2 shrink-0 rounded-full',
                            n.read ? 'bg-[#303C32]' : 'bg-[#D5F64A]',
                          )}
                        />
                        {n.complaintId && (
                          <span className="font-mono text-[11px] font-semibold text-[#D5F64A]">
                            {n.complaintId}
                          </span>
                        )}
                        <span className="truncate text-[#F5F5ED]">{n.title}</span>
                      </div>
                      <span className="shrink-0 text-[11px] text-[#A3ACA5]">{formatShortDate(n.createdAt)}</span>
                    </button>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {/* 2. ASSIGNED TICKETS + QUICK PREVIEW */}
        {section === 'tickets' && (
          <div className="flex flex-col gap-5">
            <div>
              <h1 className="text-[1.85rem] font-bold tracking-[-0.025em] text-[#F5F5ED] sm:text-[2.2rem]">
                Assigned tickets
              </h1>
              <p className="mt-1 text-xs font-medium text-[#A3ACA5] sm:text-sm">
                {staffDepartment} · Acropolis Institute
              </p>
            </div>

            {/* Search & Filters */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#A3ACA5]" aria-hidden />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tickets (ID, issue, location)..."
                  aria-label="Search assigned tickets"
                  className="h-10 w-full rounded-[10px] border border-[#303C32] bg-[#101713] pl-9 pr-3 text-xs text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
                />
              </div>

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as Status | 'all')}
                className="h-10 rounded-[10px] border border-[#303C32] bg-[#101713] px-3 text-xs font-medium text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
              >
                <option value="all">All status</option>
                <option value="assigned">Assigned</option>
                <option value="under_review">Under review</option>
                <option value="in_progress">In progress</option>
                <option value="submitted">Submitted</option>
              </select>

              <select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as Priority | 'all')}
                className="h-10 rounded-[10px] border border-[#303C32] bg-[#101713] px-3 text-xs font-medium text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
              >
                <option value="all">All priority</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              <select
                aria-label="Filter by SLA"
                value={slaFilter}
                onChange={(e) => setSlaFilter(e.target.value as 'all' | 'due_soon' | 'overdue')}
                className="h-10 rounded-[10px] border border-[#303C32] bg-[#101713] px-3 text-xs font-medium text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
              >
                <option value="all">All SLA</option>
                <option value="due_soon">Due soon / Overdue</option>
                <option value="overdue">Overdue only</option>
              </select>

              {hasActiveTicketFilters && (
                <button
                  type="button"
                  onClick={resetTicketFilters}
                  className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-[#303C32] bg-[#19211C] px-3 text-xs font-semibold text-[#D5F64A] hover:border-[#D5F64A]/50"
                >
                  <RotateCcw className="size-3.5" aria-hidden />
                  Reset
                </button>
              )}
            </div>

            {openTickets.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-[#303C32] bg-[#19211C] px-6 py-14 text-center">
                <Inbox className="size-6 text-[#A3ACA5]" aria-hidden />
                <p className="mt-2.5 text-sm font-semibold text-[#F5F5ED]">No assigned complaints.</p>
              </div>
            ) : filteredTickets.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-[#303C32] bg-[#19211C] px-6 py-14 text-center">
                <Search className="size-6 text-[#A3ACA5]" aria-hidden />
                <p className="mt-2.5 text-sm font-semibold text-[#F5F5ED]">No matching complaints.</p>
                <button
                  type="button"
                  onClick={resetTicketFilters}
                  className="mt-3 rounded-lg border border-[#303C32] bg-[#111714] px-3.5 py-1.5 text-xs font-semibold text-[#D5F64A]"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div
                className={cn(
                  'grid items-start gap-5',
                  previewTicket ? 'lg:grid-cols-[1fr_340px]' : 'grid-cols-1',
                )}
              >
                {/* Desktop Table */}
                <div className="hidden overflow-x-auto rounded-xl border border-[#303C32] bg-[#19211C] md:block">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[#303C32] text-xs font-medium text-[#A3ACA5]">
                        <th className="px-4 py-3">Ticket ID</th>
                        <th className="px-4 py-3">Issue</th>
                        <th className="px-4 py-3">Location</th>
                        <th className="px-4 py-3">Priority</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Deadline</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#303C32]/70">
                      {filteredTickets.map((t) => {
                        const sla = getSlaSummary(t)
                        const isSelected = previewTicket?.id === t.id
                        return (
                          <tr
                            key={t.id}
                            onClick={() => setPreviewId(t.id)}
                            className={cn(
                              'cursor-pointer transition-colors duration-150',
                              isSelected
                                ? 'bg-[#D5F64A]/8 shadow-[inset_3px_0_0_#D5F64A]'
                                : 'hover:bg-[#111714]/70',
                            )}
                          >
                            <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-[#D5F64A]">
                              {t.id}
                            </td>
                            <td className="max-w-[230px] truncate px-4 py-3.5 font-semibold text-[#F5F5ED]">
                              {t.title}
                            </td>
                            <td className="max-w-[160px] truncate px-4 py-3.5 text-[#A3ACA5]">{t.location}</td>
                            <td className="px-4 py-3.5">
                              <StaffPriorityBadge priority={t.priority} />
                            </td>
                            <td className="px-4 py-3.5">
                              <StaffStatusBadge status={t.status} isOverdue={sla.isOverdue} />
                            </td>
                            <td
                              className={cn(
                                'whitespace-nowrap px-4 py-3.5 text-xs font-medium',
                                sla.isOverdue
                                  ? 'text-[#F87171]'
                                  : sla.isApproaching
                                    ? 'text-[#F2BA49]'
                                    : 'text-[#A3ACA5]',
                              )}
                            >
                              {sla.dueText}
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  openTicketDetails(t.id, 'tickets')
                                }}
                                className="rounded-lg border border-[#303C32] bg-[#111714] px-2.5 py-1 text-xs font-semibold text-[#F5F5ED] hover:border-[#D5F64A]/60"
                              >
                                Details
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Ticket Cards */}
                <div className="flex flex-col gap-2.5 md:hidden">
                  {filteredTickets.map((t) => {
                    const sla = getSlaSummary(t)
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => openTicketDetails(t.id, 'tickets')}
                        className="flex flex-col gap-2 rounded-xl border border-[#303C32] bg-[#19211C] p-4 text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-[#D5F64A]">{t.id}</span>
                          <div className="flex items-center gap-1.5">
                            <StaffPriorityBadge priority={t.priority} />
                            <StaffStatusBadge status={t.status} isOverdue={sla.isOverdue} />
                          </div>
                        </div>
                        <p className="text-sm font-semibold text-[#F5F5ED]">{t.title}</p>
                        <div className="flex items-center justify-between text-xs text-[#A3ACA5]">
                          <span className="truncate">{t.location}</span>
                          <span className={sla.isOverdue ? 'text-[#F87171]' : ''}>{sla.dueText}</span>
                        </div>
                      </button>
                    )
                  })}
                </div>

                {/* Desktop Side-by-Side Quick Preview */}
                {previewTicket && (
                  <div className="hidden lg:sticky lg:top-24 lg:block">
                    <StaffQuickPreview
                      ticket={previewTicket}
                      onClose={() => setPreviewId('')}
                      onViewDetails={(id) => openTicketDetails(id, 'tickets')}
                      onResolve={(id) => openResolveWorkspace(id)}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 3. UPDATES / NOTIFICATIONS */}
        {section === 'updates' && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-[1.85rem] font-bold tracking-[-0.025em] text-[#F5F5ED] sm:text-[2.2rem]">
                  Updates
                </h1>
                <p className="mt-1 text-xs text-[#A3ACA5] sm:text-sm">
                  Assignments, SLA warnings, reopened tickets, and student confirmations.
                </p>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllNotificationsRead('staff')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#303C32] bg-[#19211C] px-3.5 text-xs font-semibold text-[#D5F64A] hover:border-[#D5F64A]/50"
                >
                  <CheckCheck className="size-3.5" aria-hidden />
                  Mark all read
                </button>
              )}
            </div>

            <div className="divide-y divide-[#303C32]/70 rounded-xl border border-[#303C32] bg-[#19211C]">
              {staffNotifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                  <Bell className="size-6 text-[#A3ACA5]" aria-hidden />
                  <p className="mt-2.5 text-sm font-semibold text-[#F5F5ED]">No updates yet.</p>
                </div>
              ) : (
                staffNotifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      void markNotificationRead(n.id)
                      if (n.complaintId) openTicketDetails(n.complaintId, 'tickets')
                    }}
                    className="flex w-full items-start justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#111714]/60"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={cn(
                          'mt-1.5 size-2 shrink-0 rounded-full',
                          n.read ? 'bg-[#303C32]' : 'bg-[#D5F64A]',
                        )}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {n.complaintId && (
                            <span className="font-mono text-xs font-semibold text-[#D5F64A]">{n.complaintId}</span>
                          )}
                          <span className="text-sm font-semibold text-[#F5F5ED]">{n.title}</span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#A3ACA5]">{n.message}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] text-[#A3ACA5]">{formatShortDate(n.createdAt)}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {/* 4. RESOLVED COMPLAINTS */}
        {section === 'resolved' && (
          <div className="flex flex-col gap-5">
            <div>
              <h1 className="text-[1.85rem] font-bold tracking-[-0.025em] text-[#F5F5ED] sm:text-[2.2rem]">
                Resolved complaints
              </h1>
              <p className="mt-1 text-xs text-[#A3ACA5] sm:text-sm">
                Completed repairs, student verification status, and feedback ratings.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#A3ACA5]" aria-hidden />
                <input
                  value={resolvedSearch}
                  onChange={(e) => setResolvedSearch(e.target.value)}
                  placeholder="Search resolved tickets..."
                  className="h-10 w-full rounded-[10px] border border-[#303C32] bg-[#101713] pl-9 pr-3 text-xs text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
                />
              </div>
              <select
                aria-label="Filter by student verification"
                value={verificationFilter}
                onChange={(e) => setVerificationFilter(e.target.value as 'all' | 'confirmed' | 'pending')}
                className="h-10 rounded-[10px] border border-[#303C32] bg-[#101713] px-3 text-xs font-medium text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
              >
                <option value="all">All verification states</option>
                <option value="confirmed">Verified solved</option>
                <option value="pending">Awaiting student confirmation</option>
              </select>
            </div>

            {filteredResolved.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-[#303C32] bg-[#19211C] px-6 py-14 text-center">
                <CheckCircle2 className="size-6 text-[#A3ACA5]" aria-hidden />
                <p className="mt-2.5 text-sm font-semibold text-[#F5F5ED]">No resolved complaints found.</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#303C32] bg-[#19211C]">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#303C32] text-xs font-medium text-[#A3ACA5]">
                      <th className="px-4 py-3">Ticket</th>
                      <th className="px-4 py-3">Issue &amp; note</th>
                      <th className="px-4 py-3">Location</th>
                      <th className="px-4 py-3">Verification</th>
                      <th className="px-4 py-3">Rating</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#303C32]/70">
                    {filteredResolved.map((t) => (
                      <tr key={t.id} className="transition-colors hover:bg-[#111714]/60">
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-[#D5F64A]">
                          {t.id}
                        </td>
                        <td className="max-w-[280px] px-4 py-3.5">
                          <p className="truncate font-semibold text-[#F5F5ED]">{t.title}</p>
                          {getResolutionNote(t) && (
                            <p className="mt-0.5 truncate text-xs text-[#A3ACA5]">{getResolutionNote(t)}</p>
                          )}
                        </td>
                        <td className="max-w-[160px] truncate px-4 py-3.5 text-xs text-[#A3ACA5]">{t.location}</td>
                        <td className="px-4 py-3.5 text-xs">
                          <span
                            className={cn(
                              'inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                              t.verificationStatus === 'confirmed'
                                ? 'border-[#65D98B]/35 bg-[#65D98B]/15 text-[#65D98B]'
                                : 'border-[#F2BA49]/35 bg-[#F2BA49]/15 text-[#F2BA49]',
                            )}
                          >
                            {t.verificationStatus === 'confirmed' ? 'Verified solved' : 'Awaiting student'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                          {t.feedback ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#D5F64A]">
                              <Star className="size-3.5 fill-[#D5F64A]" aria-hidden />
                              {t.feedback.staffRating}/5
                            </span>
                          ) : (
                            <span className="text-[#A3ACA5]">Pending</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => openTicketDetails(t.id, 'resolved')}
                            className="rounded-lg border border-[#303C32] bg-[#111714] px-2.5 py-1 text-xs font-semibold text-[#F5F5ED] hover:border-[#D5F64A]/60"
                          >
                            View details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* 5. COMPLETE TICKET DETAILS */}
        {section === 'details' && activeTicket && (
          <StaffTicketDetailsView
            ticket={activeTicket}
            staffName={staffName}
            planState={plans[activeTicket.id] ?? { status: 'idle' }}
            onLoadPlan={() => void loadPlan(activeTicket)}
            onBack={() => setSection(returnSection)}
            onOpenResolve={() => openResolveWorkspace(activeTicket.id)}
            onUpdateStatus={(nextStatus, note) =>
              updateComplaintStatus(activeTicket.id, nextStatus, staffName, note)
            }
            onAcceptTicket={() => acceptComplaint(activeTicket.id, staffName)}
            onAddRemark={(text) => addComplaintRemark(activeTicket.id, staffName, 'staff', text)}
            onRequestInfo={(question) => requestComplaintInfo(activeTicket.id, staffName, question)}
          />
        )}

        {/* 6. RESOLVE COMPLAINT WORKSPACE */}
        {section === 'resolve' && activeTicket && (
          <StaffResolveWorkspace
            ticket={activeTicket}
            onBack={() => setSection('details')}
            onResolveConfirmed={(note) =>
              updateComplaintStatus(activeTicket.id, 'resolved', staffName, note)
            }
          />
        )}
      </SupabaseGate>
    </StaffShell>
  )
}
