'use client'

import { useState } from 'react'
import {
  Building2,
  Clock,
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  ShieldAlert,
  Star,
  Tag,
  Users,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { departmentList } from '@/lib/resolver'
import { useCampus } from '@/lib/store'
import type { DepartmentName, Priority } from '@/lib/types'
import { Card, EscalationBadge, PriorityLabel, StatusBadge } from '@/components/cas-ui'

export function EscalationManagementView() {
  const { complaints, escalateComplaint, runAutoEscalationSweep, updateComplaintStatus } = useCampus()
  const [sweepMsg, setSweepMsg] = useState<string | null>(null)

  const openComplaints = complaints.filter((c) => c.status !== 'resolved')
  const tier1 = openComplaints.filter((c) => c.escalationTier === 1)
  const tier2 = openComplaints.filter((c) => c.escalationTier === 2)
  const tier3 = openComplaints.filter((c) => c.escalationTier === 3)

  async function handleSweep() {
    const count = await runAutoEscalationSweep()
    setSweepMsg(`Simulated +24h SLA progression across active tickets (${count} new escalation${count === 1 ? '' : 's'} triggered).`)
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-5 shadow-card">
        <div>
          <h2 className="font-serif text-xl font-semibold">Automatic 24h / 48h / 72h Escalation Engine</h2>
          <p className="text-xs text-muted-foreground">
            24 Hours → Department Head · 48 Hours → Administrative Officer · 72 Hours → Principal
          </p>
        </div>
        <button
          type="button"
          onClick={handleSweep}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-copper px-4 text-xs font-semibold text-white hover:bg-copper/90"
        >
          <Clock className="size-4" aria-hidden />
          Simulate +24h Auto-Escalation Sweep
        </button>
      </div>

      {sweepMsg && (
        <p className="rounded-lg border border-copper/35 bg-accent-soft px-4 py-2.5 text-xs font-medium text-copper">
          {sweepMsg}
        </p>
      )}

      {/* 3 Tier Summary Columns */}
      <div className="grid gap-4 lg:grid-cols-3">
        {[
          { tier: 1 as const, label: '24 Hours → Department Head', items: tier1, tone: 'border-warning/40 bg-warning-soft/45' },
          { tier: 2 as const, label: '48 Hours → Administrative Officer', items: tier2, tone: 'border-copper/40 bg-accent-soft/45' },
          { tier: 3 as const, label: '72 Hours → Principal Office', items: tier3, tone: 'border-danger/40 bg-danger-soft/45' },
        ].map((col) => (
          <Card key={col.tier} className={cn('p-5', col.tone)}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wide">{col.label}</p>
              <span className="rounded-full bg-card px-2.5 py-0.5 font-mono text-xs font-bold">{col.items.length}</span>
            </div>
            <ul className="mt-4 flex flex-col gap-3">
              {col.items.length === 0 ? (
                <li className="rounded-lg bg-card/70 p-3 text-xs text-muted-foreground">No tickets at this tier.</li>
              ) : (
                col.items.map((c) => (
                  <li key={c.id} className="rounded-lg border bg-card p-3.5 shadow-card">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-copper">{c.id}</span>
                      <span className="text-[11px] font-semibold text-danger">{c.hoursElapsed}h open</span>
                    </div>
                    <p className="mt-1 text-xs font-semibold leading-snug">{c.title}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {c.department} · Owner: {c.owner}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {col.tier < 3 && (
                        <button
                          type="button"
                          onClick={() => escalateComplaint(c.id, (col.tier + 1) as 2 | 3, 'Manual leadership escalation')}
                          className="rounded border px-2 py-1 text-[11px] font-semibold hover:bg-surface"
                        >
                          Escalate to Tier {col.tier + 1}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => updateComplaintStatus(c.id, 'resolved', 'Principal / Admin Override', 'Resolved via escalation intervention.')}
                        className="rounded bg-success px-2 py-1 text-[11px] font-semibold text-white hover:bg-success/90"
                      >
                        Resolve Now
                      </button>
                    </div>
                  </li>
                ))
              )}
            </ul>
          </Card>
        ))}
      </div>

      {/* All Active Complaints Escalation Control */}
      <Card className="overflow-hidden">
        <div className="border-b bg-surface/60 px-6 py-4">
          <h3 className="font-serif text-lg font-semibold">Active Ticket Escalation Controls</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-surface/30 text-left text-xs text-muted-foreground">
                <th className="px-5 py-3 font-semibold">Ticket</th>
                <th className="px-4 py-3 font-semibold">Department &amp; Owner</th>
                <th className="px-4 py-3 font-semibold">Elapsed</th>
                <th className="px-4 py-3 font-semibold">Current Tier</th>
                <th className="px-5 py-3 text-right font-semibold">Escalate</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {openComplaints.map((c) => (
                <tr key={c.id}>
                  <td className="px-5 py-3.5">
                    <span className="font-mono text-xs font-semibold text-copper">{c.id}</span>
                    <p className="text-xs font-medium">{c.title}</p>
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    <p className="font-semibold">{c.department}</p>
                    <p className="text-muted-foreground">{c.owner}</p>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs">{c.hoursElapsed}h / {c.slaHours}h</td>
                  <td className="px-4 py-3.5">
                    {c.escalationTier > 0 ? <EscalationBadge tier={c.escalationTier} /> : <span className="text-xs text-success">Within SLA</span>}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex gap-1.5">
                      {([1, 2, 3] as const).map((tier) => (
                        <button
                          key={tier}
                          type="button"
                          disabled={c.escalationTier >= tier}
                          onClick={() => escalateComplaint(c.id, tier, 'Triggered from Admin Escalation Console')}
                          className="rounded border px-2 py-1 text-[11px] font-semibold hover:bg-surface disabled:opacity-40"
                        >
                          {tier * 24}h
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

export function SystemMonitoringView() {
  const {
    departments,
    staff,
    categories,
    complaints,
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
      {/* System Performance Summary */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground uppercase">AI Auto-Routing Accuracy</p>
          <p className="mt-1 font-serif text-2xl font-semibold text-success">96.4%</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Bilingual Hindi + English NLP</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground uppercase">Active Departments</p>
          <p className="mt-1 font-serif text-2xl font-semibold">{departments.filter((d) => d.active).length}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{staff.filter((s) => s.active).length} active field staff</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground uppercase">Student Verification</p>
          <p className="mt-1 font-serif text-2xl font-semibold text-copper">
            {resolvedCount > 0 ? `${Math.round((verifiedCount / resolvedCount) * 100)}%` : '100%'}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">Reopened tickets: {reopenTotal}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground uppercase">Avg Staff Rating</p>
          <p className="mt-1 font-serif text-2xl font-semibold text-copper">4.7 ★</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Across verified closures</p>
        </Card>
      </div>

      {/* Manage Departments */}
      <Card className="p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Building2 className="size-5 text-copper" aria-hidden />
            <div>
              <h2 className="font-serif text-xl font-semibold">Manage Departments</h2>
              <p className="text-xs text-muted-foreground">Configure owning teams, department heads, and default SLA thresholds.</p>
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!newDeptName.trim()) return
              addDepartment({
                name: newDeptName.trim() as DepartmentName,
                headName: newDeptHead.trim() || 'Assigned Head',
                headEmail: `${newDeptName.trim().toLowerCase()}@acropolis.in`,
                defaultSlaHours: 24,
                active: true,
                description: 'Custom campus operations unit.',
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
              className="h-9 rounded-lg border bg-background px-3 text-xs outline-none"
            />
            <input
              value={newDeptHead}
              onChange={(e) => setNewDeptHead(e.target.value)}
              placeholder="Head of Dept"
              className="h-9 rounded-lg border bg-background px-3 text-xs outline-none"
            />
            <button type="submit" className="inline-flex h-9 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground">
              <Plus className="size-3.5" aria-hidden /> Add Dept
            </button>
          </form>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((d) => (
            <div key={d.id} className="flex flex-col justify-between gap-3 rounded-xl border bg-background p-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{d.name}</span>
                  <button
                    type="button"
                    onClick={() => toggleDepartment(d.id)}
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                      d.active ? 'bg-success-soft text-success' : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {d.active ? 'Active' : 'Paused'}
                  </button>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Head: {d.headName}</p>
                <p className="mt-1 text-xs text-muted-foreground">{d.description}</p>
              </div>
              <p className="font-mono text-[11px] text-copper">Default SLA: {d.defaultSlaHours}h</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Manage Staff */}
      <Card className="p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Users className="size-5 text-copper" aria-hidden />
            <div>
              <h2 className="font-serif text-xl font-semibold">Manage Staff Roster</h2>
              <p className="text-xs text-muted-foreground">Onboard technicians and monitor individual SLA turnaround &amp; ratings.</p>
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!newStaffName.trim()) return
              addStaffMember({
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
              className="h-9 rounded-lg border bg-background px-3 text-xs outline-none"
            />
            <input
              value={newStaffEmail}
              onChange={(e) => setNewStaffEmail(e.target.value)}
              placeholder="Email"
              className="h-9 rounded-lg border bg-background px-3 text-xs outline-none"
            />
            <select
              value={newStaffDept}
              onChange={(e) => setNewStaffDept(e.target.value as DepartmentName)}
              className="h-9 rounded-lg border bg-background px-2.5 text-xs outline-none"
            >
              {departmentList.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
            <button type="submit" className="inline-flex h-9 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground">
              <Plus className="size-3.5" aria-hidden /> Add Staff
            </button>
          </form>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y bg-surface/50 text-left text-xs text-muted-foreground">
                <th className="px-4 py-2.5 font-semibold">Staff Member</th>
                <th className="px-4 py-2.5 font-semibold">Department</th>
                <th className="px-4 py-2.5 font-semibold">Resolved</th>
                <th className="px-4 py-2.5 font-semibold">Avg Time</th>
                <th className="px-4 py-2.5 font-semibold">Rating</th>
                <th className="px-4 py-2.5 text-right font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {staff.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{s.name}</p>
                    <p className="text-xs text-muted-foreground">{s.designation} · {s.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold">{s.department}</td>
                  <td className="px-4 py-3 text-xs tabular-nums">{s.resolvedCount}</td>
                  <td className="px-4 py-3 text-xs tabular-nums">
                    {s.resolvedCount > 0 ? `${s.avgResolutionHours}h` : '—'}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-copper">
                    <span className="inline-flex items-center gap-1">
                      <Star className="size-3 fill-copper text-copper" aria-hidden />
                      {s.rating > 0 ? s.rating.toFixed(1) : '—'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleStaffMember(s.id)}
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                        s.active ? 'bg-success-soft text-success' : 'bg-muted text-muted-foreground',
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
      </Card>

      {/* Manage Complaint Categories */}
      <Card className="p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Tag className="size-5 text-copper" aria-hidden />
            <div>
              <h2 className="font-serif text-xl font-semibold">Manage Complaint Categories</h2>
              <p className="text-xs text-muted-foreground">Control AI classification taxonomy and default routing priority.</p>
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!newCatName.trim()) return
              addCategory({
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
              placeholder="New category name"
              className="h-9 rounded-lg border bg-background px-3 text-xs outline-none"
            />
            <select
              value={newCatDept}
              onChange={(e) => setNewCatDept(e.target.value as DepartmentName)}
              className="h-9 rounded-lg border bg-background px-2.5 text-xs outline-none"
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
              className="h-9 rounded-lg border bg-background px-2.5 text-xs outline-none"
            >
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <button type="submit" className="inline-flex h-9 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground">
              <Plus className="size-3.5" aria-hidden /> Add Category
            </button>
          </form>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <div key={cat.id} className="flex items-center justify-between gap-2 rounded-xl border bg-background px-4 py-3">
              <div>
                <p className="text-xs font-semibold">{cat.name}</p>
                <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
                  <span>{cat.defaultDepartment}</span>
                  <PriorityLabel priority={cat.defaultPriority} />
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleCategory(cat.id)}
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                  cat.active ? 'bg-success-soft text-success' : 'bg-muted text-muted-foreground',
                )}
              >
                {cat.active ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

export function ReportsGenerationView() {
  const { complaints } = useCampus()
  const [reportType, setReportType] = useState<'monthly' | 'department' | 'infrastructure'>('monthly')
  const [deptFilter, setDeptFilter] = useState<DepartmentName | 'All'>('All')

  const scoped = complaints.filter((c) => (reportType === 'department' && deptFilter !== 'All' ? c.department === deptFilter : true))
  const resolved = scoped.filter((c) => c.status === 'resolved')
  const emergencies = scoped.filter((c) => c.isEmergency || c.priority === 'critical')
  const escalated = scoped.filter((c) => c.escalationTier > 0)

  // Infrastructure location aggregation
  const byLocation = Object.entries(
    scoped.reduce<Record<string, { total: number; open: number; critical: number }>>((acc, c) => {
      const key = c.building || c.location.split('·')[0].trim()
      if (!acc[key]) acc[key] = { total: 0, open: 0, critical: 0 }
      acc[key].total += 1
      if (c.status !== 'resolved') acc[key].open += 1
      if (c.priority === 'critical' || c.isEmergency) acc[key].critical += 1
      return acc
    }, {}),
  ).sort((a, b) => b[1].total - a[1].total)

  function downloadCsv() {
    const headers = ['ID', 'Title', 'Category', 'Department', 'Priority', 'Status', 'Owner', 'Location', 'HoursElapsed', 'EscalationTier', 'StudentVerification']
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
    a.download = `campusresolve-${reportType}-report.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  function downloadJson() {
    const payload = {
      generatedAt: new Date().toISOString(),
      institution: 'Acropolis Institute of Technology',
      reportType,
      departmentScope: deptFilter,
      summary: {
        totalTickets: scoped.length,
        resolvedTickets: resolved.length,
        criticalOrEmergency: emergencies.length,
        escalatedTickets: escalated.length,
      },
      records: scoped,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `campusresolve-${reportType}-report.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex flex-col gap-6">
      <Card className="p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="font-serif text-xl font-semibold">Generate Accountability &amp; Infrastructure Reports</h2>
            <p className="text-xs text-muted-foreground">
              Export audit-ready monthly, departmental, or campus infrastructure reports for Principal review.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={downloadCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <FileSpreadsheet className="size-3.5" aria-hidden />
              Download CSV
            </button>
            <button
              type="button"
              onClick={downloadJson}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border bg-card px-3.5 text-xs font-semibold hover:bg-surface"
            >
              <Download className="size-3.5" aria-hidden />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border bg-card px-3.5 text-xs font-semibold hover:bg-surface"
            >
              <Printer className="size-3.5" aria-hidden />
              Print / Save PDF
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3 border-t pt-5">
          {(
            [
              { id: 'monthly', label: 'Monthly Report' },
              { id: 'department', label: 'Department Report' },
              { id: 'infrastructure', label: 'Campus Infrastructure Report' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setReportType(r.id)}
              className={cn(
                'rounded-lg border px-4 py-2 text-xs font-semibold transition-colors',
                reportType === r.id ? 'border-primary bg-primary text-primary-foreground' : 'bg-surface hover:bg-muted',
              )}
            >
              {r.label}
            </button>
          ))}

          {reportType === 'department' && (
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value as DepartmentName | 'All')}
              className="h-9 rounded-lg border bg-background px-3 text-xs font-medium outline-none"
            >
              <option value="All">All 6 Departments</option>
              {departmentList.map((d) => (
                <option key={d} value={d}>
                  {d} Department
                </option>
              ))}
            </select>
          )}
        </div>
      </Card>

      {/* Report Live Preview */}
      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-5">
          <div>
            <p className="text-xs font-semibold tracking-wider text-copper uppercase">Acropolis Institute of Technology</p>
            <h3 className="mt-1 font-serif text-2xl font-semibold capitalize">
              {reportType === 'department' && deptFilter !== 'All'
                ? `${deptFilter} Department Accountability Report`
                : `${reportType} Operations Report`}
            </h3>
            <p className="text-xs text-muted-foreground">Generated by CampusResolve AI · December 2026 Cycle</p>
          </div>
          <div className="flex gap-4 text-right text-xs">
            <div>
              <p className="text-muted-foreground">Tickets</p>
              <p className="font-serif text-xl font-semibold">{scoped.length}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Resolved</p>
              <p className="font-serif text-xl font-semibold text-success">{resolved.length}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Escalated</p>
              <p className="font-serif text-xl font-semibold text-danger">{escalated.length}</p>
            </div>
          </div>
        </div>

        {reportType === 'infrastructure' ? (
          <div className="mt-6">
            <h4 className="mb-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Problem-Prone Campus Buildings &amp; Facility Load
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y bg-surface/50 text-left text-xs text-muted-foreground">
                    <th className="px-4 py-2.5 font-semibold">Building / Zone</th>
                    <th className="px-4 py-2.5 font-semibold">Total Issues</th>
                    <th className="px-4 py-2.5 font-semibold">Active Open</th>
                    <th className="px-4 py-2.5 font-semibold">Critical / Emergency</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {byLocation.map(([loc, stats]) => (
                    <tr key={loc}>
                      <td className="px-4 py-3 font-medium">{loc}</td>
                      <td className="px-4 py-3 font-mono text-xs">{stats.total}</td>
                      <td className="px-4 py-3 font-mono text-xs">{stats.open}</td>
                      <td className="px-4 py-3 font-mono text-xs text-danger">{stats.critical}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y bg-surface/50 text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 font-semibold">ID</th>
                  <th className="px-4 py-2.5 font-semibold">Issue &amp; Location</th>
                  <th className="px-4 py-2.5 font-semibold">Department / Owner</th>
                  <th className="px-4 py-2.5 font-semibold">Priority</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {scoped.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-copper">{c.id}</td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-semibold">{c.title}</p>
                      <p className="text-[11px] text-muted-foreground">{c.location}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-medium">{c.department}</p>
                      <p className="text-muted-foreground">{c.owner}</p>
                    </td>
                    <td className="px-4 py-3">
                      <PriorityLabel priority={c.priority} pill />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={c.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
