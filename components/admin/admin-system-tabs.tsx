'use client'

import { useMemo, useState } from 'react'
import {
  Activity,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Database,
  Download,
  FileSpreadsheet,
  Loader2,
  MailCheck,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  Star,
  Tag,
  Users,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { departmentList } from '@/lib/resolver'
import { useCampus } from '@/lib/store'
import type { DepartmentName, Priority, Status } from '@/lib/types'
import { VolumeChart } from '@/components/admin/volume-chart'
import {
  formatShortDate,
  getSlaSummary,
  StaffPriorityBadge,
  StaffStatusBadge,
} from '@/components/staff/staff-ui'

/* -------------------------------------------------------------------------- */
/* 1. ESCALATION MANAGEMENT                                                   */
/* -------------------------------------------------------------------------- */

export function EscalationManagementView() {
  const { complaints, escalateComplaint, runAutoEscalationSweep, updateComplaintStatus } = useCampus()
  const [sweepMsg, setSweepMsg] = useState<string | null>(null)
  const [sweeping, setSweeping] = useState(false)
  const [search, setSearch] = useState('')
  const [tierFilter, setTierFilter] = useState<'all' | '1' | '2' | '3' | 'overdue'>('all')
  const [selectedId, setSelectedId] = useState<string>('')
  const [actionBusy, setActionBusy] = useState(false)

  const openComplaints = useMemo(() => complaints.filter((c) => c.status !== 'resolved'), [complaints])
  const overdueOrEscalated = useMemo(
    () =>
      openComplaints
        .filter((c) => c.escalationTier > 0 || c.hoursElapsed >= c.slaHours)
        .sort((a, b) => b.escalationTier - a.escalationTier || b.hoursElapsed - a.hoursElapsed),
    [openComplaints],
  )

  const tier1Count = openComplaints.filter((c) => c.escalationTier === 1).length
  const tier2Count = openComplaints.filter((c) => c.escalationTier === 2).length
  const tier3Count = openComplaints.filter((c) => c.escalationTier === 3).length

  const filteredQueue = useMemo(() => {
    const q = search.trim().toLowerCase()
    const base = tierFilter === 'all' ? openComplaints : overdueOrEscalated
    return base.filter((c) => {
      if (q) {
        const hay = `${c.id} ${c.title} ${c.department} ${c.owner}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (tierFilter === '1') return c.escalationTier === 1
      if (tierFilter === '2') return c.escalationTier === 2
      if (tierFilter === '3') return c.escalationTier === 3
      if (tierFilter === 'overdue') return c.hoursElapsed >= c.slaHours
      return true
    })
  }, [openComplaints, overdueOrEscalated, search, tierFilter])

  const selectedTicket = useMemo(() => {
    if (selectedId) {
      const found = openComplaints.find((c) => c.id === selectedId)
      if (found) return found
    }
    return overdueOrEscalated[0] ?? filteredQueue[0]
  }, [openComplaints, overdueOrEscalated, filteredQueue, selectedId])

  async function handleSweep() {
    if (sweeping) return
    setSweeping(true)
    try {
      const count = await runAutoEscalationSweep()
      setSweepMsg(
        `Auto-escalation sweep completed (${count} new escalation${count === 1 ? '' : 's'} triggered).`,
      )
    } finally {
      setSweeping(false)
    }
  }

  async function handleEscalate(id: string, tier: 1 | 2 | 3) {
    if (actionBusy) return
    setActionBusy(true)
    try {
      await escalateComplaint(id, tier, 'Triggered from Admin Escalation Management')
    } finally {
      setActionBusy(false)
    }
  }

  async function handleResolveOverride(id: string) {
    if (actionBusy) return
    setActionBusy(true)
    try {
      await updateComplaintStatus(id, 'resolved', 'Principal / Admin Override', 'Resolved via escalation intervention.')
    } finally {
      setActionBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[1.85rem] font-bold tracking-[-0.025em] text-[#F5F5ED] sm:text-[2.2rem]">
            Escalation management
          </h1>
          <p className="mt-1 text-xs text-[#A3ACA5] sm:text-sm">
            Monitor overdue tickets and enforce the 24h, 48h, and 72h escalation ladder.
          </p>
        </div>

        <button
          type="button"
          disabled={sweeping}
          onClick={() => void handleSweep()}
          className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-[#303C32] bg-[#19211C] px-4 text-xs font-semibold text-[#D5F64A] transition-colors hover:border-[#D5F64A]/50 disabled:opacity-60"
        >
          {sweeping ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Clock className="size-3.5" aria-hidden />}
          Run +24h escalation sweep
        </button>
      </div>

      {sweepMsg && (
        <div className="rounded-xl border border-[#D5F64A]/35 bg-[#D5F64A]/10 px-4 py-2.5 text-xs font-medium text-[#D5F64A]">
          {sweepMsg}
        </div>
      )}

      {/* 4 Compact Escalation Tier Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-[#A3ACA5]">
            <ShieldAlert className="size-4 text-[#F87171]" aria-hidden />
            Overdue / Escalated
          </div>
          <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#F87171] sm:text-3xl">
            {overdueOrEscalated.length}
          </p>
        </div>

        <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#A3ACA5]">24h · Department Head</p>
          <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#F2BA49] sm:text-3xl">{tier1Count}</p>
        </div>

        <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#A3ACA5]">48h · Admin Officer</p>
          <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#F2BA49] sm:text-3xl">{tier2Count}</p>
        </div>

        <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#A3ACA5]">72h · Principal Office</p>
          <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#F87171] sm:text-3xl">{tier3Count}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#A3ACA5]" aria-hidden />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search escalated tickets (ID, issue, owner)..."
            className="h-10 w-full rounded-[10px] border border-[#303C32] bg-[#101713] pl-9 pr-3 text-xs text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
          />
        </div>
        <select
          aria-label="Filter by escalation tier"
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value as typeof tierFilter)}
          className="h-10 rounded-[10px] border border-[#303C32] bg-[#101713] px-3 text-xs font-medium text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
        >
          <option value="all">All active tickets</option>
          <option value="overdue">Overdue SLA only</option>
          <option value="1">Tier 1 · 24h Dept Head</option>
          <option value="2">Tier 2 · 48h Admin Officer</option>
          <option value="3">Tier 3 · 72h Principal</option>
        </select>
      </div>

      {/* Table + Side-by-Side Escalation Timeline */}
      <div className={cn('grid items-start gap-5', selectedTicket ? 'lg:grid-cols-[1fr_360px]' : 'grid-cols-1')}>
        <div className="overflow-x-auto rounded-xl border border-[#303C32] bg-[#19211C]">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#303C32] text-xs font-medium text-[#A3ACA5]">
                <th className="px-4 py-3">Ticket ID</th>
                <th className="px-4 py-3">Issue</th>
                <th className="px-4 py-3">Department &amp; Owner</th>
                <th className="px-4 py-3">Elapsed / SLA</th>
                <th className="px-4 py-3">Escalation tier</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Escalate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#303C32]/70">
              {filteredQueue.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-xs text-[#A3ACA5]">
                    No matching complaints.
                  </td>
                </tr>
              ) : (
                filteredQueue.map((c) => {
                  const sla = getSlaSummary(c)
                  const isSelected = selectedTicket?.id === c.id
                  const nextTier = c.escalationTier < 3 ? ((c.escalationTier + 1) as 1 | 2 | 3) : null
                  return (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className={cn(
                        'cursor-pointer transition-colors duration-150',
                        isSelected ? 'bg-[#D5F64A]/8 shadow-[inset_3px_0_0_#D5F64A]' : 'hover:bg-[#111714]/60',
                      )}
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-[#D5F64A]">
                        {c.id}
                      </td>
                      <td className="max-w-[210px] truncate px-4 py-3.5 font-semibold text-[#F5F5ED]">{c.title}</td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-semibold text-[#F5F5ED]">{c.department}</p>
                        <p className="text-[#A3ACA5]">{c.owner}</p>
                      </td>
                      <td
                        className={cn(
                          'whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold',
                          sla.isOverdue ? 'text-[#F87171]' : 'text-[#A3ACA5]',
                        )}
                      >
                        {c.hoursElapsed}h / {c.slaHours}h
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {c.escalationTier > 0 ? (
                          <span className="inline-flex items-center rounded-full border border-[#F87171]/35 bg-[#F87171]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#F87171]">
                            {sla.escalationText}
                          </span>
                        ) : (
                          <span className="text-[#65D98B]">Within SLA</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StaffStatusBadge status={c.status} isOverdue={sla.isOverdue} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {nextTier ? (
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={(e) => {
                              e.stopPropagation()
                              void handleEscalate(c.id, nextTier)
                            }}
                            className="rounded-lg border border-[#303C32] bg-[#111714] px-2.5 py-1 text-xs font-semibold text-[#F2BA49] hover:border-[#F2BA49]/60"
                          >
                            Tier {nextTier}
                          </button>
                        ) : (
                          <span className="text-[11px] font-semibold text-[#F87171]">Max tier</span>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Selected Escalation Timeline & Intervention */}
        {selectedTicket && (
          <div className="flex flex-col gap-4 rounded-xl border border-[#303C32] bg-[#19211C] p-5 text-xs lg:sticky lg:top-24">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono text-xs font-semibold text-[#D5F64A]">{selectedTicket.id}</span>
                <h3 className="mt-1 text-base font-bold text-[#F5F5ED]">{selectedTicket.title}</h3>
              </div>
              <StaffPriorityBadge priority={selectedTicket.priority} />
            </div>

            <dl className="space-y-2 border-y border-[#303C32] py-3">
              <div className="flex justify-between gap-2">
                <dt className="text-[#A3ACA5]">Department</dt>
                <dd className="font-semibold text-[#F5F5ED]">{selectedTicket.department}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#A3ACA5]">Current owner</dt>
                <dd className="font-semibold text-[#F5F5ED]">{selectedTicket.owner}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#A3ACA5]">Elapsed vs SLA</dt>
                <dd className="font-mono font-semibold text-[#F87171]">
                  {selectedTicket.hoursElapsed}h / {selectedTicket.slaHours}h
                </dd>
              </div>
            </dl>

            {/* Escalation Vertical Timeline */}
            <div>
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-[#A3ACA5]">
                Escalation timeline
              </p>
              <ol className="space-y-3">
                {[
                  { label: 'Complaint submitted', sub: formatShortDate(selectedTicket.createdAt), state: 'done' as const },
                  { label: 'Staff assigned', sub: `${selectedTicket.owner} (${selectedTicket.department})`, state: 'done' as const },
                  {
                    label: '24h · Department Head',
                    sub: selectedTicket.escalationTier >= 1 ? 'Escalated' : 'Pending 24h threshold',
                    state:
                      selectedTicket.escalationTier > 1
                        ? ('done' as const)
                        : selectedTicket.escalationTier === 1
                          ? ('current' as const)
                          : ('future' as const),
                  },
                  {
                    label: '48h · Administrative Officer',
                    sub: selectedTicket.escalationTier >= 2 ? 'Escalated' : 'Pending 48h threshold',
                    state:
                      selectedTicket.escalationTier > 2
                        ? ('done' as const)
                        : selectedTicket.escalationTier === 2
                          ? ('current' as const)
                          : ('future' as const),
                  },
                  {
                    label: '72h · Principal Office',
                    sub: selectedTicket.escalationTier >= 3 ? 'Escalated to Principal' : 'Pending 72h threshold',
                    state: selectedTicket.escalationTier === 3 ? ('current' as const) : ('future' as const),
                  },
                ].map((step, i, arr) => (
                  <li key={step.label} className="relative flex gap-2.5 pl-1">
                    {i < arr.length - 1 && (
                      <span
                        aria-hidden
                        className={cn(
                          'absolute left-[10px] top-5 h-[calc(100%-2px)] w-px',
                          step.state === 'done' ? 'bg-[#65D98B]/40' : 'bg-[#303C32]',
                        )}
                      />
                    )}
                    <span
                      className={cn(
                        'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border',
                        step.state === 'done'
                          ? 'border-[#65D98B] bg-[#65D98B]/20 text-[#65D98B]'
                          : step.state === 'current'
                            ? 'border-[#F87171] bg-[#F87171]/20 text-[#F87171]'
                            : 'border-[#303C32] bg-[#101713] text-[#A3ACA5]',
                      )}
                    >
                      {step.state === 'done' ? (
                        <Check className="size-2.5" aria-hidden />
                      ) : (
                        <span className={cn('size-1.5 rounded-full', step.state === 'current' ? 'bg-[#F87171]' : 'bg-[#303C32]')} />
                      )}
                    </span>
                    <div>
                      <p className={cn('font-semibold', step.state === 'future' ? 'text-[#A3ACA5]' : 'text-[#F5F5ED]')}>
                        {step.label}
                      </p>
                      <p className="text-[11px] text-[#A3ACA5]">{step.sub}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex flex-col gap-2 border-t border-[#303C32] pt-3">
              {selectedTicket.escalationTier < 3 && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() =>
                    void handleEscalate(selectedTicket.id, (selectedTicket.escalationTier + 1) as 1 | 2 | 3)
                  }
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[10px] bg-[#D5F64A] px-4 text-xs font-bold text-[#111714] hover:opacity-90 disabled:opacity-50"
                >
                  <ArrowUpRight className="size-3.5" aria-hidden />
                  Escalate to Tier {selectedTicket.escalationTier + 1}
                </button>
              )}
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void handleResolveOverride(selectedTicket.id)}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[10px] border border-[#303C32] bg-[#111714] px-4 text-xs font-semibold text-[#65D98B] hover:border-[#65D98B]/50 disabled:opacity-50"
              >
                <CheckCircle2 className="size-3.5" aria-hidden />
                Resolve now (Admin override)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* 2. SYSTEM MANAGEMENT                                                       */
/* -------------------------------------------------------------------------- */

export function SystemMonitoringView() {
  const {
    departments,
    staff,
    categories,
    complaints,
    configured,
    schemaReady,
    addDepartment,
    toggleDepartment,
    addStaffMember,
    toggleStaffMember,
    addCategory,
    toggleCategory,
  } = useCampus()

  const [newDeptName, setNewDeptName] = useState('')
  const [newDeptHead, setNewDeptHead] = useState('')
  const [newStaffName, setNewStaffName] = useState('')
  const [newStaffEmail, setNewStaffEmail] = useState('')
  const [newStaffDept, setNewStaffDept] = useState<DepartmentName>('Electrical')
  const [newCatName, setNewCatName] = useState('')
  const [newCatDept, setNewCatDept] = useState<DepartmentName>('Electrical')
  const [newCatPrio, setNewCatPrio] = useState<Priority>('medium')

  const verifiedCount = complaints.filter((c) => c.verificationStatus === 'confirmed').length
  const resolvedCount = complaints.filter((c) => c.status === 'resolved').length
  const reopenTotal = complaints.reduce((s, c) => s + c.reopenCount, 0)

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[1.85rem] font-bold tracking-[-0.025em] text-[#F5F5ED] sm:text-[2.2rem]">
          System configuration
        </h1>
        <p className="mt-1 text-xs text-[#A3ACA5] sm:text-sm">
          Manage campus departments, active staff roster, complaint taxonomy, and platform health.
        </p>
      </div>

      {/* System Status Summary */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4">
          <div className="flex items-center gap-2 text-xs text-[#A3ACA5]">
            <Database className="size-4 text-[#65D98B]" aria-hidden />
            Supabase Database
          </div>
          <p className="mt-2 text-lg font-bold text-[#65D98B]">
            {configured && schemaReady ? 'Connected' : 'Setup required'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#A3ACA5]">RLS &amp; server routes active</p>
        </div>

        <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4">
          <div className="flex items-center gap-2 text-xs text-[#A3ACA5]">
            <MailCheck className="size-4 text-[#D5F64A]" aria-hidden />
            Email Dispatch
          </div>
          <p className="mt-2 text-lg font-bold text-[#F5F5ED]">Server SMTP</p>
          <p className="mt-0.5 text-[11px] text-[#A3ACA5]">Assignment &amp; resolution alerts</p>
        </div>

        <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4">
          <div className="flex items-center gap-2 text-xs text-[#A3ACA5]">
            <Activity className="size-4 text-[#D5F64A]" aria-hidden />
            Active Units
          </div>
          <p className="mt-2 text-lg font-bold text-[#F5F5ED]">
            {departments.filter((d) => d.active).length} depts · {staff.filter((s) => s.active).length} staff
          </p>
          <p className="mt-0.5 text-[11px] text-[#A3ACA5]">{categories.filter((c) => c.active).length} active categories</p>
        </div>

        <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4">
          <div className="flex items-center gap-2 text-xs text-[#A3ACA5]">
            <CheckCircle2 className="size-4 text-[#65D98B]" aria-hidden />
            Student Verification
          </div>
          <p className="mt-2 text-lg font-bold text-[#F5F5ED]">
            {resolvedCount > 0 ? `${Math.round((verifiedCount / resolvedCount) * 100)}%` : '100%'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#A3ACA5]">Reopened total: {reopenTotal}</p>
        </div>
      </div>

      {/* Departments */}
      <section className="rounded-xl border border-[#303C32] bg-[#19211C] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Building2 className="size-5 text-[#D5F64A]" aria-hidden />
            <div>
              <h2 className="text-base font-bold text-[#F5F5ED]">Department records</h2>
              <p className="text-xs text-[#A3ACA5]">Configure owning teams, heads, and default SLA thresholds.</p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!newDeptName.trim()) return
              void addDepartment({
                name: newDeptName.trim() as DepartmentName,
                headName: newDeptHead.trim() || 'Assigned Head',
                headEmail: `${newDeptName.trim().toLowerCase()}@acropolis.in`,
                defaultSlaHours: 24,
                active: true,
                description: 'Campus operations unit.',
              })
              setNewDeptName('')
              setNewDeptHead('')
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              value={newDeptName}
              onChange={(e) => setNewDeptName(e.target.value)}
              placeholder="Department name"
              className="h-9 rounded-lg border border-[#303C32] bg-[#101713] px-3 text-xs text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
            />
            <input
              value={newDeptHead}
              onChange={(e) => setNewDeptHead(e.target.value)}
              placeholder="Head of Dept"
              className="h-9 rounded-lg border border-[#303C32] bg-[#101713] px-3 text-xs text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
            />
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#D5F64A] px-3 text-xs font-bold text-[#111714]"
            >
              <Plus className="size-3.5" aria-hidden />
              Add dept
            </button>
          </form>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((d) => (
            <div key={d.id} className="flex flex-col justify-between gap-2.5 rounded-xl border border-[#303C32] bg-[#101713] p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#F5F5ED]">{d.name}</span>
                  <button
                    type="button"
                    onClick={() => void toggleDepartment(d.id)}
                    className={cn(
                      'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                      d.active
                        ? 'border-[#65D98B]/35 bg-[#65D98B]/15 text-[#65D98B]'
                        : 'border-[#303C32] bg-[#19211C] text-[#A3ACA5]',
                    )}
                  >
                    {d.active ? 'Active' : 'Paused'}
                  </button>
                </div>
                <p className="mt-1 text-xs text-[#A3ACA5]">Head: {d.headName}</p>
              </div>
              <p className="font-mono text-[11px] text-[#D5F64A]">Default SLA: {d.defaultSlaHours}h</p>
            </div>
          ))}
        </div>
      </section>

      {/* Staff Roster */}
      <section className="rounded-xl border border-[#303C32] bg-[#19211C] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Users className="size-5 text-[#D5F64A]" aria-hidden />
            <div>
              <h2 className="text-base font-bold text-[#F5F5ED]">Staff records</h2>
              <p className="text-xs text-[#A3ACA5]">Manage active technicians and monitor turnaround ratings.</p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!newStaffName.trim()) return
              void addStaffMember({
                name: newStaffName.trim(),
                email: newStaffEmail.trim() || `${newStaffName.trim().toLowerCase().replace(/\s+/g, '.')}@acropolis.in`,
                department: newStaffDept,
                designation: 'Field Specialist',
                active: true,
              })
              setNewStaffName('')
              setNewStaffEmail('')
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              value={newStaffName}
              onChange={(e) => setNewStaffName(e.target.value)}
              placeholder="Staff full name"
              className="h-9 rounded-lg border border-[#303C32] bg-[#101713] px-3 text-xs text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
            />
            <input
              value={newStaffEmail}
              onChange={(e) => setNewStaffEmail(e.target.value)}
              placeholder="Email"
              className="h-9 rounded-lg border border-[#303C32] bg-[#101713] px-3 text-xs text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
            />
            <select
              value={newStaffDept}
              onChange={(e) => setNewStaffDept(e.target.value as DepartmentName)}
              className="h-9 rounded-lg border border-[#303C32] bg-[#101713] px-2.5 text-xs text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
            >
              {departmentList.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#D5F64A] px-3 text-xs font-bold text-[#111714]"
            >
              <Plus className="size-3.5" aria-hidden />
              Add staff
            </button>
          </form>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-y border-[#303C32] text-xs font-medium text-[#A3ACA5]">
                <th className="px-4 py-2.5">Staff Member</th>
                <th className="px-4 py-2.5">Department</th>
                <th className="px-4 py-2.5">Resolved</th>
                <th className="px-4 py-2.5">Avg Time</th>
                <th className="px-4 py-2.5">Rating</th>
                <th className="px-4 py-2.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#303C32]/70">
              {staff.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#F5F5ED]">{s.name}</p>
                    <p className="text-xs text-[#A3ACA5]">{s.designation} · {s.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-[#F5F5ED]">{s.department}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[#F5F5ED]">{s.resolvedCount}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[#A3ACA5]">
                    {s.resolvedCount > 0 ? `${s.avgResolutionHours}h` : '—'}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#D5F64A]">
                    <span className="inline-flex items-center gap-1">
                      <Star className="size-3 fill-[#D5F64A]" aria-hidden />
                      {s.rating > 0 ? s.rating.toFixed(1) : '—'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void toggleStaffMember(s.id)}
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                        s.active
                          ? 'border-[#65D98B]/35 bg-[#65D98B]/15 text-[#65D98B]'
                          : 'border-[#303C32] bg-[#101713] text-[#A3ACA5]',
                      )}
                    >
                      {s.active ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Categories */}
      <section className="rounded-xl border border-[#303C32] bg-[#19211C] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Tag className="size-5 text-[#D5F64A]" aria-hidden />
            <div>
              <h2 className="text-base font-bold text-[#F5F5ED]">Complaint categories</h2>
              <p className="text-xs text-[#A3ACA5]">Control classification taxonomy and default routing priority.</p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!newCatName.trim()) return
              void addCategory({
                name: newCatName.trim(),
                defaultDepartment: newCatDept,
                defaultPriority: newCatPrio,
                active: true,
              })
              setNewCatName('')
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Category name"
              className="h-9 rounded-lg border border-[#303C32] bg-[#101713] px-3 text-xs text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
            />
            <select
              value={newCatDept}
              onChange={(e) => setNewCatDept(e.target.value as DepartmentName)}
              className="h-9 rounded-lg border border-[#303C32] bg-[#101713] px-2.5 text-xs text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
            >
              {departmentList.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
            <select
              value={newCatPrio}
              onChange={(e) => setNewCatPrio(e.target.value as Priority)}
              className="h-9 rounded-lg border border-[#303C32] bg-[#101713] px-2.5 text-xs text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
            >
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#D5F64A] px-3 text-xs font-bold text-[#111714]"
            >
              <Plus className="size-3.5" aria-hidden />
              Add category
            </button>
          </form>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <div key={cat.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#303C32] bg-[#101713] px-4 py-3 text-xs">
              <div>
                <p className="font-semibold text-[#F5F5ED]">{cat.name}</p>
                <p className="text-[11px] text-[#A3ACA5]">
                  {cat.defaultDepartment} · {cat.defaultPriority}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void toggleCategory(cat.id)}
                className={cn(
                  'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                  cat.active
                    ? 'border-[#65D98B]/35 bg-[#65D98B]/15 text-[#65D98B]'
                    : 'border-[#303C32] bg-[#19211C] text-[#A3ACA5]',
                )}
              >
                {cat.active ? 'Active' : 'Paused'}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* 3. REPORTS & ANALYTICS                                                     */
/* -------------------------------------------------------------------------- */

export function ReportsGenerationView() {
  const { complaints } = useCampus()
  const [periodFilter, setPeriodFilter] = useState<'7d' | '30d' | 'all'>('30d')
  const [deptFilter, setDeptFilter] = useState<DepartmentName | 'All'>('All')
  const [statusFilter, setStatusFilter] = useState<Status | 'all'>('all')
  const [reportType, setReportType] = useState<'monthly' | 'department' | 'infrastructure'>('monthly')

  const scoped = useMemo(() => {
    const now = Date.now()
    const cutoff =
      periodFilter === '7d' ? now - 7 * 86400_000 : periodFilter === '30d' ? now - 30 * 86400_000 : 0
    return complaints.filter((c) => {
      if (deptFilter !== 'All' && c.department !== deptFilter) return false
      if (statusFilter !== 'all' && c.status !== statusFilter) return false
      if (cutoff > 0) {
        const dt = new Date(c.createdAtIso || c.createdAt).getTime()
        if (!Number.isNaN(dt) && dt < cutoff) return false
      }
      return true
    })
  }, [complaints, periodFilter, deptFilter, statusFilter])

  const resolved = useMemo(() => scoped.filter((c) => c.status === 'resolved'), [scoped])
  const openCount = scoped.length - resolved.length
  const escalated = useMemo(
    () => scoped.filter((c) => c.status !== 'resolved' && (c.escalationTier > 0 || c.hoursElapsed >= c.slaHours)),
    [scoped],
  )

  const resolutionRate = scoped.length > 0 ? Math.round((resolved.length / scoped.length) * 1000) / 10 : 0

  const avgResolutionHours = useMemo(() => {
    const hours = resolved.map((c) => c.resolutionHours).filter((h): h is number => typeof h === 'number')
    if (hours.length === 0) return 0
    return Math.round((hours.reduce((s, h) => s + h, 0) / hours.length) * 10) / 10
  }, [resolved])

  const slaCompliance = useMemo(() => {
    if (scoped.length === 0) return 100
    const compliant = scoped.length - escalated.length
    return Math.round((compliant / scoped.length) * 1000) / 10
  }, [scoped.length, escalated.length])

  const trendData = useMemo(() => {
    const grouped = scoped.reduce<
      Record<string, { period: string; resolved: number; open: number; sortKey: number }>
    >((acc, c) => {
      const dt = new Date(c.createdAtIso || c.createdAt)
      const label = Number.isNaN(dt.getTime())
        ? c.createdAt.split(',')[0] || 'Recent'
        : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(dt)
      const sortKey = Number.isNaN(dt.getTime()) ? 0 : dt.getTime()
      if (!acc[label]) acc[label] = { period: label, resolved: 0, open: 0, sortKey }
      if (c.status === 'resolved') acc[label].resolved += 1
      else acc[label].open += 1
      return acc
    }, {})
    return Object.values(grouped)
      .sort((a, b) => a.sortKey - b.sortKey)
      .slice(-10)
      .map(({ period, resolved: r, open: o }) => ({ period, resolved: r, open: o }))
  }, [scoped])

  const deptPerformance = useMemo(() => {
    return departmentList
      .filter((d) => deptFilter === 'All' || d === deptFilter)
      .map((dept) => {
        const list = scoped.filter((c) => c.department === dept)
        const open = list.filter((c) => c.status !== 'resolved').length
        const res = list.filter((c) => c.status === 'resolved')
        const overdue = list.filter(
          (c) => c.status !== 'resolved' && (c.hoursElapsed >= c.slaHours || c.escalationTier > 0),
        ).length
        const hrs = res.map((c) => c.resolutionHours).filter((h): h is number => typeof h === 'number')
        const avgH = hrs.length ? Math.round((hrs.reduce((s, h) => s + h, 0) / hrs.length) * 10) / 10 : 0
        const sla = list.length === 0 ? 100 : Math.round(((list.length - overdue) / list.length) * 1000) / 10
        return { dept, total: list.length, open, resolved: res.length, avgH, sla, overdue }
      })
  }, [scoped, deptFilter])

  function downloadCsv() {
    const headers = ['ID', 'Title', 'Category', 'Department', 'Priority', 'Status', 'Owner', 'Location', 'HoursElapsed', 'EscalationTier', 'Verification']
    const rows = scoped.map((c) => [
      c.id,
      `"${c.title.replace(/"/g, '""')}"`,
      `"${c.category}"`,
      c.department,
      c.priority,
      c.status,
      `"${c.owner}"`,
      `"${c.location}"`,
      String(c.hoursElapsed),
      String(c.escalationTier),
      c.verificationStatus,
    ])
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `resolvex-${reportType}-report.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  function downloadJson() {
    const payload = {
      generatedAt: new Date().toISOString(),
      institution: 'Acropolis Institute of Technology',
      periodFilter,
      reportType,
      departmentScope: deptFilter,
      summary: {
        totalTickets: scoped.length,
        openTickets: openCount,
        resolvedTickets: resolved.length,
        resolutionRatePct: resolutionRate,
        slaCompliancePct: slaCompliance,
        escalatedTickets: escalated.length,
      },
      records: scoped,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `resolvex-${reportType}-report.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[1.85rem] font-bold tracking-[-0.025em] text-[#F5F5ED] sm:text-[2.2rem]">
            Reports and analytics
          </h1>
          <p className="mt-1 text-xs text-[#A3ACA5] sm:text-sm">
            Analyze complaint trends, resolution performance, and departmental SLA compliance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={downloadCsv}
            className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-[#D5F64A] px-4 text-xs font-bold text-[#111714] transition-opacity hover:opacity-90"
          >
            <FileSpreadsheet className="size-3.5" aria-hidden />
            Export report
          </button>
          <button
            type="button"
            onClick={downloadJson}
            className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-[#303C32] bg-[#19211C] px-3.5 text-xs font-semibold text-[#F5F5ED] hover:border-[#D5F64A]/50"
          >
            <Download className="size-3.5" aria-hidden />
            JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-[#303C32] bg-[#19211C] px-3.5 text-xs font-semibold text-[#F5F5ED] hover:border-[#D5F64A]/50"
          >
            <Printer className="size-3.5" aria-hidden />
            Print
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <select
          aria-label="Reporting period"
          value={periodFilter}
          onChange={(e) => setPeriodFilter(e.target.value as typeof periodFilter)}
          className="h-10 rounded-[10px] border border-[#303C32] bg-[#101713] px-3 text-xs font-medium text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
        >
          <option value="7d">Period: Last 7 days</option>
          <option value="30d">Period: Last 30 days</option>
          <option value="all">Period: All time</option>
        </select>

        <select
          aria-label="Report department"
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value as DepartmentName | 'All')}
          className="h-10 rounded-[10px] border border-[#303C32] bg-[#101713] px-3 text-xs font-medium text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
        >
          <option value="All">Department: All Departments</option>
          {departmentList.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          aria-label="Report status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as Status | 'all')}
          className="h-10 rounded-[10px] border border-[#303C32] bg-[#101713] px-3 text-xs font-medium text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
        >
          <option value="all">Status: All statuses</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under review</option>
          <option value="assigned">Assigned</option>
          <option value="in_progress">In progress</option>
          <option value="resolved">Resolved</option>
        </select>

        <select
          aria-label="Report type"
          value={reportType}
          onChange={(e) => setReportType(e.target.value as typeof reportType)}
          className="h-10 rounded-[10px] border border-[#303C32] bg-[#101713] px-3 text-xs font-medium text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
        >
          <option value="monthly">Monthly report</option>
          <option value="department">Department report</option>
          <option value="infrastructure">Infrastructure report</option>
        </select>
      </div>

      {/* Resolution Trend + Compact KPI Stack */}
      <div className="grid gap-5 lg:grid-cols-[1.5fr_0.9fr]">
        <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#F5F5ED]">Resolution trend</h2>
            <span className="text-xs text-[#A3ACA5]">{scoped.length} scoped tickets</span>
          </div>
          <div className="h-[240px] w-full">
            {trendData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[#A3ACA5]">
                No complaints in selected period.
              </div>
            ) : (
              <VolumeChart
                data={trendData}
                variant="area"
                primaryKey="resolved"
                primaryLabel="Resolved"
                secondaryKey="open"
                secondaryLabel="Open"
              />
            )}
          </div>
        </div>

        <div className="grid gap-3">
          <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4">
            <p className="text-xs text-[#A3ACA5]">Resolution rate</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#F5F5ED]">{resolutionRate}%</p>
          </div>
          <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4">
            <p className="text-xs text-[#A3ACA5]">Avg. resolution time</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#F5F5ED]">
              {avgResolutionHours > 0 ? `${avgResolutionHours}h` : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-4">
            <p className="text-xs text-[#A3ACA5]">SLA compliance</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#D5F64A]">{slaCompliance}%</p>
          </div>
        </div>
      </div>

      {/* Department Performance Table */}
      <section className="overflow-hidden rounded-xl border border-[#303C32] bg-[#19211C]">
        <div className="border-b border-[#303C32] px-5 py-4">
          <h2 className="text-sm font-bold text-[#F5F5ED]">Department performance</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#303C32] text-xs font-medium text-[#A3ACA5]">
                <th className="px-5 py-3">Department</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Open tickets</th>
                <th className="px-4 py-3 text-right">Resolved tickets</th>
                <th className="px-4 py-3 text-right">Avg. resolution time</th>
                <th className="px-4 py-3 text-right">Overdue</th>
                <th className="px-5 py-3 text-right">SLA compliance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#303C32]/70">
              {deptPerformance.map((row) => (
                <tr key={row.dept} className="transition-colors hover:bg-[#111714]/60">
                  <td className="px-5 py-3.5 font-semibold text-[#F5F5ED]">{row.dept}</td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-[#A3ACA5]">{row.total}</td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-[#F5F5ED]">{row.open}</td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-[#65D98B]">{row.resolved}</td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-[#A3ACA5]">
                    {row.avgH > 0 ? `${row.avgH}h` : '—'}
                  </td>
                  <td
                    className={cn(
                      'px-4 py-3.5 text-right font-mono text-xs font-semibold',
                      row.overdue > 0 ? 'text-[#F87171]' : 'text-[#A3ACA5]',
                    )}
                  >
                    {row.overdue}
                  </td>
                  <td
                    className={cn(
                      'px-5 py-3.5 text-right font-mono text-xs font-semibold',
                      row.sla >= 90 ? 'text-[#65D98B]' : row.sla >= 75 ? 'text-[#D5F64A]' : 'text-[#F87171]',
                    )}
                  >
                    {row.sla}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
