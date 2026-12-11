'use client'

import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FolderOpen,
  Inbox,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { departmentList } from '@/lib/resolver'
import { useCampus } from '@/lib/store'
import type { DepartmentName, Priority, Status } from '@/lib/types'
import { SupabaseGate } from '@/components/supabase-gate'
import { AdminShell, type AdminTab } from '@/components/admin/admin-shell'
import { InsightsPanel } from '@/components/admin/insights-panel'
import { DepartmentWorkloadChart, VolumeChart } from '@/components/admin/volume-chart'
import { AdminTicketDetailPanel } from '@/components/admin/admin-ticket-panel'
import {
  EscalationManagementView,
  ReportsGenerationView,
  SystemMonitoringView,
} from '@/components/admin/admin-system-tabs'
import { getSlaSummary, StaffPriorityBadge, StaffStatusBadge } from '@/components/staff/staff-ui'

const PAGE_SIZE = 8

export function AdminOverview() {
  const { complaints, staff, notifications, reassignComplaint } = useCampus()

  const [tab, setTab] = useState<AdminTab>('dashboard')
  const [period, setPeriod] = useState<'7d' | '30d' | 'all'>('30d')
  const [chartMode, setChartMode] = useState<'area' | 'bar'>('area')
  const [globalSearch, setGlobalSearch] = useState('')

  // Accountability filters & selection
  const [accSearch, setAccSearch] = useState('')
  const [deptFilter, setDeptFilter] = useState<DepartmentName | 'All'>('All')
  const [statusFilter, setStatusFilter] = useState<Status | 'all'>('all')
  const [priorityFilter, setPriorityFilter] = useState<Priority | 'all'>('all')
  const [escFilter, setEscFilter] = useState<'all' | 'escalated' | 'overdue'>('all')
  const [staffFilter, setStaffFilter] = useState<string>('all')
  const [selectedId, setSelectedId] = useState<string>('')
  const [page, setPage] = useState(1)

  const scopedOverviewComplaints = useMemo(() => {
    if (period === 'all') return complaints
    const cutoff = Date.now() - (period === '7d' ? 7 : 30) * 86400_000
    return complaints.filter((c) => {
      const dt = new Date(c.createdAtIso || c.createdAt).getTime()
      return Number.isNaN(dt) || dt >= cutoff
    })
  }, [complaints, period])

  const openComplaints = useMemo(
    () => scopedOverviewComplaints.filter((c) => c.status !== 'resolved'),
    [scopedOverviewComplaints],
  )
  const resolvedComplaints = useMemo(
    () => scopedOverviewComplaints.filter((c) => c.status === 'resolved'),
    [scopedOverviewComplaints],
  )
  const overdueComplaints = useMemo(
    () =>
      openComplaints.filter((c) => c.hoursElapsed >= c.slaHours || c.escalationTier > 0),
    [openComplaints],
  )
  const emergencyComplaints = useMemo(
    () => openComplaints.filter((c) => c.isEmergency || c.priority === 'critical'),
    [openComplaints],
  )

  const allOpenCount = useMemo(() => complaints.filter((c) => c.status !== 'resolved').length, [complaints])
  const allEscalatedCount = useMemo(
    () => complaints.filter((c) => c.status !== 'resolved' && (c.escalationTier > 0 || c.hoursElapsed >= c.slaHours)).length,
    [complaints],
  )

  const unreadAdminCount = useMemo(
    () =>
      notifications.filter(
        (n) => !n.read && (n.recipientRole === 'admin' || n.recipientRole === 'staff'),
      ).length,
    [notifications],
  )

  const departmentMetrics = useMemo(() => {
    return departmentList.map((dept) => {
      const deptAll = scopedOverviewComplaints.filter((c) => c.department === dept)
      const open = deptAll.filter((c) => c.status !== 'resolved').length
      const resolved = deptAll.filter((c) => c.status === 'resolved').length
      const overdue = deptAll.filter(
        (c) => c.status !== 'resolved' && (c.hoursElapsed >= c.slaHours || c.escalationTier > 0),
      ).length
      const sla =
        deptAll.length === 0 ? 100 : Math.max(50, Math.round(((deptAll.length - overdue) / deptAll.length) * 100))
      const deptResolved = deptAll.filter((c) => c.status === 'resolved')
      const resolvedWithHours = deptResolved.filter((c) => typeof c.resolutionHours === 'number')
      const avgHours =
        resolvedWithHours.length > 0
          ? Math.round(resolvedWithHours.reduce((s, c) => s + (c.resolutionHours ?? 0), 0) / resolvedWithHours.length)
          : 0
      return { name: dept, open, active: open, resolved, avgHours, sla }
    })
  }, [scopedOverviewComplaints])

  const campusHealthScore = useMemo(() => {
    if (scopedOverviewComplaints.length === 0) return 100
    const avgSla = departmentMetrics.reduce((sum, d) => sum + d.sla, 0) / Math.max(1, departmentMetrics.length)
    const penalty = overdueComplaints.length * 1.5 + emergencyComplaints.length * 1
    return Math.max(54, Math.min(99, Math.round(avgSla - penalty + 4)))
  }, [scopedOverviewComplaints.length, departmentMetrics, overdueComplaints.length, emergencyComplaints.length])

  const dailyVolumeTrend = useMemo(() => {
    const grouped = scopedOverviewComplaints.reduce<
      Record<string, { period: string; submitted: number; resolved: number; sortKey: number }>
    >((acc, c) => {
      const dt = new Date(c.createdAtIso || c.createdAt)
      const label = Number.isNaN(dt.getTime())
        ? c.createdAt.split(',')[0] || 'Recent'
        : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(dt)
      const sortKey = Number.isNaN(dt.getTime()) ? 0 : dt.getTime()
      if (!acc[label]) acc[label] = { period: label, submitted: 0, resolved: 0, sortKey }
      acc[label].submitted += 1
      if (c.status === 'resolved') acc[label].resolved += 1
      return acc
    }, {})
    return Object.values(grouped)
      .sort((a, b) => a.sortKey - b.sortKey)
      .slice(-10)
      .map(({ period: p, submitted, resolved }) => ({ period: p, submitted, resolved }))
  }, [scopedOverviewComplaints])

  const urgentTickets = useMemo(() => {
    return [...openComplaints]
      .sort((a, b) => {
        if (a.isEmergency !== b.isEmergency) return a.isEmergency ? -1 : 1
        if (a.escalationTier !== b.escalationTier) return b.escalationTier - a.escalationTier
        return b.hoursElapsed - a.hoursElapsed
      })
      .slice(0, 6)
  }, [openComplaints])

  const topLocations = useMemo(() => {
    const counts = scopedOverviewComplaints.reduce<Record<string, number>>((acc, c) => {
      const loc = c.building || c.location.split('·')[0].trim()
      acc[loc] = (acc[loc] ?? 0) + 1
      return acc
    }, {})
    return Object.entries(counts)
      .map(([location, count]) => ({ location, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
  }, [scopedOverviewComplaints])

  // Accountability filtering + pagination
  const filteredAccountability = useMemo(() => {
    const q = accSearch.trim().toLowerCase()
    return complaints.filter((c) => {
      if (q) {
        const hay = `${c.id} ${c.title} ${c.department} ${c.owner} ${c.location}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (deptFilter !== 'All' && c.department !== deptFilter) return false
      if (statusFilter !== 'all' && c.status !== statusFilter) return false
      if (priorityFilter !== 'all' && c.priority !== priorityFilter) return false
      if (escFilter === 'escalated' && c.escalationTier === 0) return false
      if (escFilter === 'overdue' && c.hoursElapsed < c.slaHours) return false
      if (staffFilter !== 'all' && c.ownerId !== staffFilter && c.owner !== staffFilter) return false
      return true
    })
  }, [complaints, accSearch, deptFilter, statusFilter, priorityFilter, escFilter, staffFilter])

  const totalPages = Math.max(1, Math.ceil(filteredAccountability.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paginatedAccountability = useMemo(
    () => filteredAccountability.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredAccountability, safePage],
  )

  const selectedTicket = useMemo(() => {
    if (selectedId) {
      const found = complaints.find((c) => c.id === selectedId)
      if (found) return found
    }
    return paginatedAccountability[0]
  }, [complaints, paginatedAccountability, selectedId])

  const hasAccountabilityFilters =
    Boolean(accSearch.trim()) ||
    deptFilter !== 'All' ||
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    escFilter !== 'all' ||
    staffFilter !== 'all'

  function clearAccountabilityFilters() {
    setAccSearch('')
    setDeptFilter('All')
    setStatusFilter('all')
    setPriorityFilter('all')
    setEscFilter('all')
    setStaffFilter('all')
    setPage(1)
  }

  function openInAccountability(complaintId?: string, dept?: DepartmentName) {
    if (dept) setDeptFilter(dept)
    if (complaintId) setSelectedId(complaintId)
    setPage(1)
    setTab('accountability')
  }

  const pageTitles: Record<AdminTab, string> = {
    dashboard: 'Executive Overview',
    accountability: 'Accountability',
    escalations: 'Escalations',
    system: 'System',
    reports: 'Reports',
  }

  return (
    <AdminShell
      activeTab={tab}
      pageTitle={pageTitles[tab]}
      openCount={allOpenCount}
      escalationCount={allEscalatedCount}
      unreadCount={unreadAdminCount}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
      onGlobalSearchSubmit={() => {
        setAccSearch(globalSearch)
        setPage(1)
        setTab('accountability')
      }}
      onNavigate={setTab}
      onSelectComplaint={(cid) => openInAccountability(cid)}
    >
      <SupabaseGate>
        {/* 1. EXECUTIVE OVERVIEW */}
        {tab === 'dashboard' && (
          <div className="flex flex-col gap-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-[1.85rem] font-bold tracking-[-0.025em] text-[#F5F5ED] sm:text-[2.2rem]">
                  Campus overview
                </h1>
                <p className="mt-1 text-xs text-[#A3ACA5] sm:text-sm">
                  Real-time complaints, resolution status, and department workload.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#303C32] bg-[#19211C] px-3 text-xs">
                  <ShieldCheck className="size-3.5 text-[#65D98B]" aria-hidden />
                  <span className="text-[#A3ACA5]">Campus health:</span>
                  <span className="font-mono font-bold text-[#D5F64A]">{campusHealthScore}/100</span>
                </div>

                <select
                  aria-label="Overview period"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as typeof period)}
                  className="h-9 rounded-[10px] border border-[#303C32] bg-[#19211C] px-3 text-xs font-semibold text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
                >
                  <option value="7d">Last 7 days</option>
                  <option value="30d">Last 30 days</option>
                  <option value="all">All time</option>
                </select>
              </div>
            </div>

            {/* 4-Card Primary Statistics */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs font-medium text-[#A3ACA5]">
                  <ClipboardList className="size-4 text-[#D5F64A]" aria-hidden />
                  Total complaints
                </div>
                <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#F5F5ED] sm:text-3xl">
                  {scopedOverviewComplaints.length}
                </p>
              </div>

              <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs font-medium text-[#A3ACA5]">
                  <FolderOpen className="size-4 text-[#F2BA49]" aria-hidden />
                  Open
                </div>
                <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#F5F5ED] sm:text-3xl">
                  {openComplaints.length}
                </p>
              </div>

              <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs font-medium text-[#A3ACA5]">
                  <CheckCircle2 className="size-4 text-[#65D98B]" aria-hidden />
                  Resolved
                </div>
                <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#65D98B] sm:text-3xl">
                  {resolvedComplaints.length}
                </p>
              </div>

              <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs font-medium text-[#A3ACA5]">
                  <AlertTriangle className="size-4 text-[#F87171]" aria-hidden />
                  Overdue
                </div>
                <p
                  className={cn(
                    'mt-2.5 text-2xl font-bold tabular-nums sm:text-3xl',
                    overdueComplaints.length > 0 ? 'text-[#F87171]' : 'text-[#F5F5ED]',
                  )}
                >
                  {overdueComplaints.length}
                </p>
              </div>
            </div>

            {/* Side-by-Side Analytics: Complaint Trend + Department Workload */}
            <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
              <section className="rounded-xl border border-[#303C32] bg-[#19211C] p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#F5F5ED]">Complaint trend</h2>
                  <div className="flex items-center gap-1 rounded-lg border border-[#303C32] bg-[#101713] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setChartMode('area')}
                      className={cn(
                        'rounded-md px-2.5 py-1 font-semibold transition-colors',
                        chartMode === 'area' ? 'bg-[#D5F64A] text-[#111714]' : 'text-[#A3ACA5] hover:text-[#F5F5ED]',
                      )}
                    >
                      Area
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartMode('bar')}
                      className={cn(
                        'rounded-md px-2.5 py-1 font-semibold transition-colors',
                        chartMode === 'bar' ? 'bg-[#D5F64A] text-[#111714]' : 'text-[#A3ACA5] hover:text-[#F5F5ED]',
                      )}
                    >
                      Bar
                    </button>
                  </div>
                </div>
                <div className="h-[235px] w-full">
                  {dailyVolumeTrend.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-xs text-[#A3ACA5]">
                      No complaints in selected period.
                    </div>
                  ) : (
                    <VolumeChart data={dailyVolumeTrend} variant={chartMode} />
                  )}
                </div>
              </section>

              <section className="rounded-xl border border-[#303C32] bg-[#19211C] p-5">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#F5F5ED]">Department workload (open tickets)</h2>
                  <span className="text-[11px] text-[#A3ACA5]">Click bar to filter</span>
                </div>
                <div className="h-[235px] w-full">
                  <DepartmentWorkloadChart
                    data={departmentMetrics}
                    onSelectDepartment={(dept) => openInAccountability(undefined, dept as DepartmentName)}
                  />
                </div>
              </section>
            </div>

            {/* Urgent Tickets Table */}
            <section aria-labelledby="urgent-tickets-heading" className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h2 id="urgent-tickets-heading" className="text-base font-bold text-[#F5F5ED]">
                  Urgent tickets ({urgentTickets.length})
                </h2>
                <button
                  type="button"
                  onClick={() => openInAccountability()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#D5F64A] hover:underline"
                >
                  View all
                  <ArrowRight className="size-3.5" aria-hidden />
                </button>
              </div>

              {urgentTickets.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-[#303C32] bg-[#19211C] px-6 py-10 text-center">
                  <Inbox className="size-5 text-[#A3ACA5]" aria-hidden />
                  <p className="mt-2 text-xs font-semibold text-[#F5F5ED]">No complaints to display.</p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#303C32] bg-[#19211C]">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[#303C32] text-xs font-medium text-[#A3ACA5]">
                        <th className="px-4 py-3">Ticket ID</th>
                        <th className="px-4 py-3">Issue</th>
                        <th className="px-4 py-3">Department</th>
                        <th className="px-4 py-3">Assigned</th>
                        <th className="px-4 py-3">SLA</th>
                        <th className="px-4 py-3">Priority</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#303C32]/70">
                      {urgentTickets.map((t) => {
                        const sla = getSlaSummary(t)
                        return (
                          <tr
                            key={t.id}
                            onClick={() => openInAccountability(t.id)}
                            className="cursor-pointer transition-colors hover:bg-[#111714]/70"
                          >
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-[#D5F64A]">
                              {t.id}
                            </td>
                            <td className="max-w-[240px] truncate px-4 py-3 font-semibold text-[#F5F5ED]">
                              {t.title}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-xs text-[#A3ACA5]">{t.department}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-xs text-[#F5F5ED]">{t.owner}</td>
                            <td
                              className={cn(
                                'whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold',
                                sla.isOverdue ? 'text-[#F87171]' : sla.isApproaching ? 'text-[#F2BA49]' : 'text-[#A3ACA5]',
                              )}
                            >
                              {sla.statusLabel}
                            </td>
                            <td className="px-4 py-3">
                              <StaffPriorityBadge priority={t.priority} />
                            </td>
                            <td className="px-4 py-3">
                              <StaffStatusBadge status={t.status} isOverdue={sla.isOverdue} />
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Campus Intelligence & AI Executive Brief */}
            <InsightsPanel
              metrics={{
                total: scopedOverviewComplaints.length,
                active: openComplaints.length,
                resolved: resolvedComplaints.length,
                emergencyCount: emergencyComplaints.length,
                escalatedCount: overdueComplaints.length,
                healthScore: campusHealthScore,
                departments: departmentMetrics.map(({ name, open, avgHours, sla }) => ({
                  name,
                  open,
                  avgHours,
                  sla,
                })),
                topLocations,
              }}
            />
          </div>
        )}

        {/* 2. ACCOUNTABILITY MANAGEMENT */}
        {tab === 'accountability' && (
          <div className="flex flex-col gap-5">
            <div>
              <h1 className="text-[1.85rem] font-bold tracking-[-0.025em] text-[#F5F5ED] sm:text-[2.2rem]">
                Accountability
              </h1>
              <p className="mt-1 text-xs text-[#A3ACA5] sm:text-sm">
                Manage, assign, and track the resolution of complaints across departments.
              </p>
            </div>

            {/* Filter Toolbar */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#A3ACA5]" aria-hidden />
                <input
                  value={accSearch}
                  onChange={(e) => {
                    setAccSearch(e.target.value)
                    setPage(1)
                  }}
                  placeholder="Search ticket ID, issue, owner..."
                  aria-label="Search accountability tickets"
                  className="h-10 w-full rounded-[10px] border border-[#303C32] bg-[#101713] pl-9 pr-3 text-xs text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
                />
              </div>

              <select
                aria-label="Filter by department"
                value={deptFilter}
                onChange={(e) => {
                  setDeptFilter(e.target.value as DepartmentName | 'All')
                  setPage(1)
                }}
                className="h-10 rounded-[10px] border border-[#303C32] bg-[#101713] px-3 text-xs font-medium text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
              >
                <option value="All">All Departments</option>
                {departmentList.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as Status | 'all')
                  setPage(1)
                }}
                className="h-10 rounded-[10px] border border-[#303C32] bg-[#101713] px-3 text-xs font-medium text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
              >
                <option value="all">All Statuses</option>
                <option value="submitted">Submitted</option>
                <option value="under_review">Under review</option>
                <option value="assigned">Assigned</option>
                <option value="in_progress">In progress</option>
                <option value="resolved">Resolved</option>
              </select>

              <select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value as Priority | 'all')
                  setPage(1)
                }}
                className="h-10 rounded-[10px] border border-[#303C32] bg-[#101713] px-3 text-xs font-medium text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
              >
                <option value="all">All Priorities</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              <select
                aria-label="Filter by escalation"
                value={escFilter}
                onChange={(e) => {
                  setEscFilter(e.target.value as typeof escFilter)
                  setPage(1)
                }}
                className="h-10 rounded-[10px] border border-[#303C32] bg-[#101713] px-3 text-xs font-medium text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
              >
                <option value="all">All SLA / Escalations</option>
                <option value="escalated">Escalated only</option>
                <option value="overdue">Overdue SLA</option>
              </select>

              <select
                aria-label="Filter by assigned staff"
                value={staffFilter}
                onChange={(e) => {
                  setStaffFilter(e.target.value)
                  setPage(1)
                }}
                className="h-10 rounded-[10px] border border-[#303C32] bg-[#101713] px-3 text-xs font-medium text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
              >
                <option value="all">All Staff</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              {hasAccountabilityFilters && (
                <button
                  type="button"
                  onClick={clearAccountabilityFilters}
                  className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-[#303C32] bg-[#19211C] px-3 text-xs font-semibold text-[#D5F64A] hover:border-[#D5F64A]/50"
                >
                  <RotateCcw className="size-3.5" aria-hidden />
                  Clear filters
                </button>
              )}
            </div>

            {complaints.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-[#303C32] bg-[#19211C] px-6 py-14 text-center">
                <Inbox className="size-6 text-[#A3ACA5]" aria-hidden />
                <p className="mt-2.5 text-sm font-semibold text-[#F5F5ED]">No complaints to display.</p>
              </div>
            ) : filteredAccountability.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-[#303C32] bg-[#19211C] px-6 py-14 text-center">
                <Search className="size-6 text-[#A3ACA5]" aria-hidden />
                <p className="mt-2.5 text-sm font-semibold text-[#F5F5ED]">No matching complaints.</p>
                <button
                  type="button"
                  onClick={clearAccountabilityFilters}
                  className="mt-3 rounded-lg border border-[#303C32] bg-[#111714] px-3.5 py-1.5 text-xs font-semibold text-[#D5F64A]"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div
                className={cn(
                  'grid items-start gap-5',
                  selectedTicket ? 'lg:grid-cols-[1fr_360px]' : 'grid-cols-1',
                )}
              >
                <div className="flex flex-col gap-3">
                  {/* Desktop Table */}
                  <div className="hidden overflow-x-auto rounded-xl border border-[#303C32] bg-[#19211C] md:block">
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-[#303C32] text-xs font-medium text-[#A3ACA5]">
                          <th className="px-4 py-3">Ticket ID</th>
                          <th className="px-4 py-3">Issue</th>
                          <th className="px-4 py-3">Department</th>
                          <th className="px-4 py-3">Owner</th>
                          <th className="px-4 py-3">SLA</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Priority</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#303C32]/70">
                        {paginatedAccountability.map((c) => {
                          const sla = getSlaSummary(c)
                          const isSelected = selectedTicket?.id === c.id
                          return (
                            <tr
                              key={c.id}
                              onClick={() => setSelectedId(c.id)}
                              className={cn(
                                'cursor-pointer transition-colors duration-150',
                                isSelected
                                  ? 'bg-[#D5F64A]/8 shadow-[inset_3px_0_0_#D5F64A]'
                                  : 'hover:bg-[#111714]/70',
                              )}
                            >
                              <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-[#D5F64A]">
                                {c.id}
                              </td>
                              <td className="max-w-[220px] truncate px-4 py-3.5 font-semibold text-[#F5F5ED]">
                                {c.title}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 text-xs text-[#A3ACA5]">{c.department}</td>
                              <td className="whitespace-nowrap px-4 py-3.5 text-xs text-[#F5F5ED]">{c.owner}</td>
                              <td
                                className={cn(
                                  'whitespace-nowrap px-4 py-3.5 font-mono text-xs',
                                  sla.isOverdue ? 'font-semibold text-[#F87171]' : 'text-[#A3ACA5]',
                                )}
                              >
                                {c.hoursElapsed}h / {c.slaHours}h
                              </td>
                              <td className="px-4 py-3.5">
                                <StaffStatusBadge status={c.status} isOverdue={sla.isOverdue} />
                              </td>
                              <td className="px-4 py-3.5 text-right">
                                <StaffPriorityBadge priority={c.priority} />
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="flex flex-col gap-2.5 md:hidden">
                    {paginatedAccountability.map((c) => {
                      const sla = getSlaSummary(c)
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedId(c.id)}
                          className={cn(
                            'flex flex-col gap-2 rounded-xl border p-4 text-left',
                            selectedTicket?.id === c.id
                              ? 'border-[#D5F64A] bg-[#19211C]'
                              : 'border-[#303C32] bg-[#19211C]',
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-[#D5F64A]">{c.id}</span>
                            <div className="flex items-center gap-1.5">
                              <StaffPriorityBadge priority={c.priority} />
                              <StaffStatusBadge status={c.status} isOverdue={sla.isOverdue} />
                            </div>
                          </div>
                          <p className="text-sm font-semibold text-[#F5F5ED]">{c.title}</p>
                          <div className="flex items-center justify-between text-xs text-[#A3ACA5]">
                            <span>{c.department} · {c.owner}</span>
                            <span>{c.hoursElapsed}h / {c.slaHours}h</span>
                          </div>
                        </button>
                      )
                    })}
                  </div>

                  {/* Pagination */}
                  <div className="flex items-center justify-between text-xs text-[#A3ACA5]">
                    <span>
                      Showing {(safePage - 1) * PAGE_SIZE + 1}–
                      {Math.min(safePage * PAGE_SIZE, filteredAccountability.length)} of{' '}
                      {filteredAccountability.length} tickets
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="rounded-lg border border-[#303C32] bg-[#19211C] px-2.5 py-1 font-semibold text-[#F5F5ED] disabled:opacity-40"
                      >
                        Prev
                      </button>
                      <span className="px-2 font-mono text-[#F5F5ED]">
                        {safePage}/{totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="rounded-lg border border-[#303C32] bg-[#19211C] px-2.5 py-1 font-semibold text-[#F5F5ED] disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </div>

                {/* Administrative Ticket Details + Reassign Panel */}
                {selectedTicket && (
                  <div className="lg:sticky lg:top-24">
                    <AdminTicketDetailPanel
                      ticket={selectedTicket}
                      staffList={staff}
                      allComplaints={complaints}
                      onClose={() => setSelectedId('')}
                      onReassign={reassignComplaint}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 3. ESCALATIONS */}
        {tab === 'escalations' && <EscalationManagementView />}

        {/* 4. SYSTEM */}
        {tab === 'system' && <SystemMonitoringView />}

        {/* 5. REPORTS */}
        {tab === 'reports' && <ReportsGenerationView />}
      </SupabaseGate>
    </AdminShell>
  )
}
