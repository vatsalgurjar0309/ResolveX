'use client'

import { useMemo, useState } from 'react'
import {
  BarChart3,
  FileSpreadsheet,
  MapPin,
  Settings,
  ShieldAlert,
  Users,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { departmentList } from '@/lib/resolver'
import { useCampus } from '@/lib/store'
import type { DepartmentName } from '@/lib/types'
import { AppShell, type NavItem } from '@/components/app-shell'
import { Card, EscalationBadge, PageHeader, PriorityLabel, Stat, StatusBadge } from '@/components/cas-ui'
import { CountUpNumber, LayeredCardStack, RevealBlock, TiltSurface } from '@/components/motion-primitives'
import { SupabaseGate } from '@/components/supabase-gate'
import { InsightsPanel } from '@/components/admin/insights-panel'
import { DepartmentWorkloadChart, VolumeChart } from '@/components/admin/volume-chart'
import {
  EscalationManagementView,
  ReportsGenerationView,
  SystemMonitoringView,
} from '@/components/admin/admin-system-tabs'

type AdminTab = 'dashboard' | 'accountability' | 'escalations' | 'system' | 'reports'

export function AdminOverview() {
  const { complaints, staff, currentUser, accounts, reassignComplaint } = useCampus()
  const [tab, setTab] = useState<AdminTab>('dashboard')
  const [analyticsDept, setAnalyticsDept] = useState<DepartmentName | 'All'>('All')
  const [chartMode, setChartMode] = useState<'area' | 'bar'>('area')
  const [reassignDraft, setReassignDraft] = useState<Record<string, DepartmentName>>({})

  const activeAdmin = currentUser?.role === 'admin' ? currentUser : accounts.find((a) => a.role === 'admin')

  const activeComplaints = useMemo(() => complaints.filter((c) => c.status !== 'resolved'), [complaints])
  const resolvedComplaints = useMemo(() => complaints.filter((c) => c.status === 'resolved'), [complaints])
  const emergencyComplaints = useMemo(
    () => complaints.filter((c) => c.status !== 'resolved' && (c.isEmergency || c.priority === 'critical')),
    [complaints],
  )
  const escalatedComplaints = useMemo(
    () => activeComplaints.filter((c) => c.escalationTier > 0 || c.hoursElapsed >= c.slaHours),
    [activeComplaints],
  )

  const analyticsComplaints = useMemo(() => {
    if (analyticsDept === 'All') return complaints
    return complaints.filter((c) => c.department === analyticsDept)
  }, [complaints, analyticsDept])

  const departmentMetrics = useMemo(() => {
    return departmentList.map((dept) => {
      const deptAll = complaints.filter((c) => c.department === dept)
      const open = deptAll.filter((c) => c.status !== 'resolved').length
      const resolved = deptAll.filter((c) => c.status === 'resolved').length
      const overdue = deptAll.filter(
        (c) => c.status !== 'resolved' && (c.hoursElapsed >= c.slaHours || c.escalationTier > 0),
      ).length
      const sla =
        deptAll.length === 0 ? 100 : Math.max(60, Math.round(((deptAll.length - overdue) / deptAll.length) * 100))
      const deptResolved = deptAll.filter((c) => c.status === 'resolved')
      const resolvedWithHours = deptResolved.filter((c) => typeof c.resolutionHours === 'number')
      const avgHours =
        resolvedWithHours.length > 0
          ? Math.round(resolvedWithHours.reduce((s, c) => s + (c.resolutionHours ?? 0), 0) / resolvedWithHours.length)
          : 0
      return { name: dept, open, active: open, resolved, avgHours, sla }
    })
  }, [complaints, staff])

  const visibleDeptMetrics = useMemo(() => {
    if (analyticsDept === 'All') return departmentMetrics
    return departmentMetrics.filter((d) => d.name === analyticsDept)
  }, [departmentMetrics, analyticsDept])

  const categoryStats = useMemo(() => {
    const counts = analyticsComplaints.reduce<Record<string, number>>((acc, c) => {
      acc[c.category] = (acc[c.category] ?? 0) + 1
      return acc
    }, {})
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
  }, [analyticsComplaints])

  const locationHotspots = useMemo(() => {
    const counts = analyticsComplaints.reduce<Record<string, number>>((acc, c) => {
      const loc = c.building || c.location.split('·')[0].trim()
      acc[loc] = (acc[loc] ?? 0) + 1
      return acc
    }, {})
    return Object.entries(counts)
      .map(([location, count]) => ({ location, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
  }, [analyticsComplaints])

  const allLocationHotspots = useMemo(() => {
    const counts = complaints.reduce<Record<string, number>>((acc, c) => {
      const loc = c.building || c.location.split('·')[0].trim()
      acc[loc] = (acc[loc] ?? 0) + 1
      return acc
    }, {})
    return Object.entries(counts)
      .map(([location, count]) => ({ location, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
  }, [complaints])

  const avgResolutionHours = useMemo(() => {
    const hours = resolvedComplaints
      .map((c) => c.resolutionHours)
      .filter((h): h is number => typeof h === 'number')
    if (hours.length === 0) return 0
    return Math.round(hours.reduce((s, h) => s + h, 0) / hours.length)
  }, [resolvedComplaints])

  const criticalOpenCount = useMemo(
    () => activeComplaints.filter((c) => c.priority === 'critical' || c.isEmergency).length,
    [activeComplaints],
  )

  const resolvedTodayCount = useMemo(() => {
    const todayPrefix = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date())
    return resolvedComplaints.filter(
      (c) => Boolean(c.resolvedAt && c.resolvedAt.startsWith(todayPrefix)),
    ).length
  }, [resolvedComplaints])

  const campusHealthScore = useMemo(() => {
    if (complaints.length === 0) return 100
    const avgSla =
      departmentMetrics.reduce((sum, d) => sum + d.sla, 0) / Math.max(1, departmentMetrics.length)
    const escalationPenalty = escalatedComplaints.length * 3
    const emergencyPenalty = emergencyComplaints.length * 2
    return Math.max(54, Math.min(99, Math.round(avgSla - escalationPenalty * 0.5 - emergencyPenalty * 0.5 + 8)))
  }, [complaints.length, departmentMetrics, escalatedComplaints.length, emergencyComplaints.length])

  const operationalStatus = useMemo(() => {
    if (complaints.length === 0) {
      return { label: 'Ready', toneClass: 'bg-success-soft text-success' }
    }
    if (campusHealthScore >= 88) {
      return { label: 'Excellent', toneClass: 'bg-success-soft text-success' }
    }
    if (campusHealthScore >= 72) {
      return { label: 'Stable', toneClass: 'bg-accent-soft text-copper' }
    }
    return { label: 'Attention Required', toneClass: 'bg-danger-soft text-danger' }
  }, [campusHealthScore])

  const dailyVolumeTrend = useMemo(() => {
    const grouped = analyticsComplaints.reduce<
      Record<string, { period: string; submitted: number; resolved: number; sortKey: number }>
    >((acc, c) => {
      const dt = new Date(c.createdAtIso)
      const period = Number.isNaN(dt.getTime())
        ? c.createdAt.split(',')[0] || 'Recent'
        : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(dt)
      const sortKey = Number.isNaN(dt.getTime()) ? 0 : dt.getTime()
      if (!acc[period]) acc[period] = { period, submitted: 0, resolved: 0, sortKey }
      acc[period].submitted += 1
      if (c.status === 'resolved') acc[period].resolved += 1
      return acc
    }, {})
    return Object.values(grouped)
      .sort((a, b) => a.sortKey - b.sortKey)
      .slice(-8)
      .map(({ period, submitted, resolved }) => ({ period, submitted, resolved }))
  }, [analyticsComplaints])

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Executive Overview', icon: BarChart3 },
    { id: 'accountability', label: 'Accountability', icon: Users, badge: activeComplaints.length },
    { id: 'escalations', label: 'Escalations', icon: ShieldAlert, badge: escalatedComplaints.length },
    { id: 'system', label: 'System Setup', icon: Settings },
    { id: 'reports', label: 'Reports', icon: FileSpreadsheet },
  ]

  async function handleReassign(complaintId: string) {
    const targetDept = reassignDraft[complaintId]
    if (!targetDept) return
    const candidate = staff.find((s) => s.department === targetDept && s.active) ?? staff[0]
    if (candidate) {
      await reassignComplaint(complaintId, targetDept, candidate.id, candidate.name)
    }
  }

  return (
    <AppShell
      role="admin"
      navItems={navItems}
      activeTab={tab}
      onTabChange={(id) => setTab(id as AdminTab)}
      onSelectComplaint={() => setTab('accountability')}
    >
      <SupabaseGate>
        <div className="flex flex-col gap-14">
          <PageHeader
            eyebrow={`Executive Console · ${activeAdmin?.name ?? 'Administration'}`}
            title={activeAdmin?.isPrincipal ? 'Principal Executive Command' : 'Campus Accountability Overview'}
            description="Institution-wide health telemetry, departmental SLA governance, and automated executive briefings."
            action={
              <>
                <button
                  type="button"
                  onClick={() => setTab('escalations')}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-danger-soft px-4 text-xs font-semibold text-danger transition-colors hover:bg-danger hover:text-white"
                >
                  <ShieldAlert className="size-4" aria-hidden />
                  {escalatedComplaints.length} Escalated
                </button>
                <button
                  type="button"
                  onClick={() => setTab('reports')}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  <FileSpreadsheet className="size-4" aria-hidden />
                  Generate Report
                </button>
              </>
            }
          />

          {/* TAB 1: Executive Command Center */}
          {tab === 'dashboard' && (
            <div className="flex flex-col gap-14">
              {/* PRIMARY FOCUS: Campus Health Score Centerpiece */}
              <LayeredCardStack>
                <TiltSurface intensity={1.2}>
                  <section
                    aria-label="Campus Health Score"
                    className="rounded-3xl bg-gradient-to-br from-card via-card to-surface/65 p-8 shadow-[0_18px_48px_-16px_rgba(19,38,56,0.09)] sm:p-11"
                  >
                    <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
                      <div className="flex flex-col gap-4">
                        <div className="flex flex-wrap items-center gap-3">
                          <span aria-hidden className="h-0.5 w-8 bg-copper" />
                          <span className="text-[11px] font-semibold tracking-[0.18em] text-copper uppercase">
                            Campus Health Score
                          </span>
                          <span
                            className={cn(
                              'rounded-full px-3 py-1 text-xs font-semibold',
                              operationalStatus.toneClass,
                            )}
                          >
                            Campus Operational Status: {operationalStatus.label}
                          </span>
                        </div>

                        <div className="flex items-baseline gap-3">
                          <span className="font-serif text-6xl font-semibold tracking-tight tabular-nums text-foreground sm:text-7xl lg:text-8xl">
                            <CountUpNumber value={campusHealthScore} />
                          </span>
                          <span className="font-serif text-2xl text-muted-foreground sm:text-3xl">/ 100</span>
                        </div>

                        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
                          Composite institutional index across {departmentMetrics.length} campus departments factoring live
                          SLA adherence, emergency load ({emergencyComplaints.length}), and 24h–72h escalations (
                          {escalatedComplaints.length}).
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-4 sm:gap-5">
                        <div className="rounded-2xl bg-surface/60 px-6 py-4">
                          <p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                            Open Issues
                          </p>
                          <p className="mt-1 font-serif text-3xl font-semibold text-warning tabular-nums">
                            <CountUpNumber value={activeComplaints.length} />
                          </p>
                        </div>
                        <div className="rounded-2xl bg-surface/60 px-6 py-4">
                          <p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                            Critical Issues
                          </p>
                          <p
                            className={cn(
                              'mt-1 font-serif text-3xl font-semibold tabular-nums',
                              criticalOpenCount > 0 ? 'text-danger' : 'text-success',
                            )}
                          >
                            <CountUpNumber value={criticalOpenCount} />
                          </p>
                        </div>
                        <div className="rounded-2xl bg-surface/60 px-6 py-4">
                          <p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                            Resolved Today
                          </p>
                          <p className="mt-1 font-serif text-3xl font-semibold text-success tabular-nums">
                            <CountUpNumber value={resolvedTodayCount} />
                          </p>
                        </div>
                        <div className="rounded-2xl bg-surface/60 px-6 py-4">
                          <p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                            Avg Resolution Time
                          </p>
                          <p className="mt-1 font-serif text-3xl font-semibold text-copper tabular-nums">
                            <CountUpNumber value={avgResolutionHours} suffix="h" />
                          </p>
                        </div>
                      </div>
                    </div>
                  </section>
                </TiltSurface>
              </LayeredCardStack>

              {/* SECOND SECTION: Strictly 4 KPIs */}
              <div className="grid grid-cols-2 gap-x-8 gap-y-8 border-y border-border/40 py-8 lg:grid-cols-4 lg:divide-x lg:divide-border/40">
                <Stat
                  label="Open Issues"
                  value={<CountUpNumber value={activeComplaints.length} />}
                  tone="warning"
                  hint={`${complaints.length} total live records`}
                />
                <div className="lg:pl-8">
                  <Stat
                    label="Resolved"
                    value={<CountUpNumber value={resolvedComplaints.length} />}
                    tone="success"
                    hint="Student-verified completions"
                  />
                </div>
                <div className="lg:pl-8">
                  <Stat
                    label="Escalated"
                    value={<CountUpNumber value={escalatedComplaints.length} />}
                    tone={escalatedComplaints.length > 0 ? 'danger' : 'success'}
                    hint="24h / 48h / 72h SLA tiers"
                  />
                </div>
                <div className="lg:pl-8">
                  <Stat
                    label="Average Resolution"
                    value={<CountUpNumber value={avgResolutionHours} suffix="h" />}
                    tone="copper"
                    hint="Campus SLA target: 24h"
                  />
                </div>
              </div>

              {/* SECONDARY FOCUS 1: Large AI Executive Brief */}
              <RevealBlock>
                <InsightsPanel
                  metrics={{
                    total: complaints.length,
                    active: activeComplaints.length,
                    resolved: resolvedComplaints.length,
                    emergencyCount: emergencyComplaints.length,
                    escalatedCount: escalatedComplaints.length,
                    healthScore: campusHealthScore,
                    departments: departmentMetrics.map((d) => ({
                      name: d.name,
                      open: d.open,
                      avgHours: d.avgHours,
                      sla: d.sla,
                    })),
                    topLocations: allLocationHotspots,
                  }}
                />
              </RevealBlock>

              {/* SECONDARY FOCUS 2: Interactive Campus Analytics & Department Performance */}
              <RevealBlock delayMs={80}>
                <section aria-label="Campus Analytics" className="flex flex-col gap-8">
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
                    <div>
                      <h2 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
                        Campus Analytics
                      </h2>
                      <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                        Interactive velocity trends, department workload, and location hotspots.
                      </p>
                    </div>

                    {/* Interactive Filtering & Chart Type Controls */}
                    <div className="flex flex-wrap items-center gap-3">
                      <div role="tablist" aria-label="Filter analytics by department" className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={analyticsDept === 'All'}
                          onClick={() => setAnalyticsDept('All')}
                          className={cn(
                            'rounded-full px-3.5 py-1.5 text-xs font-medium transition-all',
                            analyticsDept === 'All'
                              ? 'bg-primary text-primary-foreground shadow-sm'
                              : 'bg-surface/65 text-muted-foreground hover:bg-surface hover:text-foreground',
                          )}
                        >
                          All
                        </button>
                        {departmentList.map((dept) => (
                          <button
                            key={dept}
                            type="button"
                            role="tab"
                            aria-selected={analyticsDept === dept}
                            onClick={() => setAnalyticsDept(dept)}
                            className={cn(
                              'rounded-full px-3.5 py-1.5 text-xs font-medium transition-all',
                              analyticsDept === dept
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'bg-surface/65 text-muted-foreground hover:bg-surface hover:text-foreground',
                            )}
                          >
                            {dept}
                          </button>
                        ))}
                      </div>

                      <div className="flex rounded-xl bg-surface p-1" role="group" aria-label="Chart visualization mode">
                        <button
                          type="button"
                          onClick={() => setChartMode('area')}
                          className={cn(
                            'rounded-lg px-3 py-1 text-xs font-medium transition-colors',
                            chartMode === 'area' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground',
                          )}
                        >
                          Trend
                        </button>
                        <button
                          type="button"
                          onClick={() => setChartMode('bar')}
                          className={cn(
                            'rounded-lg px-3 py-1 text-xs font-medium transition-colors',
                            chartMode === 'bar' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground',
                          )}
                        >
                          Bars
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-8 lg:grid-cols-2">
                    <Card className="p-8">
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <h3 className="font-serif text-xl font-semibold">Term Resolution Trend</h3>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {analyticsDept === 'All' ? 'All departments' : `${analyticsDept} department`} · Submitted vs.
                            resolved
                          </p>
                        </div>
                        <div className="flex gap-3 text-[11px] text-muted-foreground">
                          <span className="flex items-center gap-1.5">
                            <span className="size-2 rounded-full bg-[#b5683a]" /> Submitted
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="size-2 rounded-full bg-[#132638]" /> Resolved
                          </span>
                        </div>
                      </div>
                      <div className="mt-6 h-64">
                        {dailyVolumeTrend.length === 0 ? (
                          <div className="flex h-full items-center justify-center rounded-2xl bg-surface/40 text-xs text-muted-foreground">
                            No submissions recorded yet — live trend renders on first complaint.
                          </div>
                        ) : (
                          <VolumeChart data={dailyVolumeTrend} variant={chartMode} />
                        )}
                      </div>
                    </Card>

                    <Card className="p-8">
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <h3 className="font-serif text-xl font-semibold">Department Workload</h3>
                          <p className="mt-0.5 text-xs text-muted-foreground">Active vs. resolved issues</p>
                        </div>
                        <div className="flex gap-3 text-[11px] text-muted-foreground">
                          <span className="flex items-center gap-1.5">
                            <span className="size-2 rounded-full bg-[#b5683a]" /> Active
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="size-2 rounded-full bg-[#166c44]" /> Resolved
                          </span>
                        </div>
                      </div>
                      <div className="mt-6 h-64">
                        <DepartmentWorkloadChart data={visibleDeptMetrics} />
                      </div>
                    </Card>
                  </div>

                  <div className="grid gap-8 lg:grid-cols-2">
                    <Card className="p-8">
                      <h3 className="font-serif text-xl font-semibold">Most Common Issues</h3>
                      {categoryStats.length === 0 ? (
                        <p className="mt-6 text-xs text-muted-foreground">No categories logged yet.</p>
                      ) : (
                        <ul className="mt-6 flex flex-col gap-4">
                          {categoryStats.slice(0, 5).map((c) => {
                            const pct = Math.round((c.value / Math.max(1, analyticsComplaints.length)) * 100)
                            return (
                              <li key={c.name} className="flex flex-col gap-2">
                                <div className="flex justify-between text-xs">
                                  <span className="font-medium text-foreground">{c.name}</span>
                                  <span className="font-mono font-semibold text-muted-foreground">{c.value}</span>
                                </div>
                                <div className="h-2 overflow-hidden rounded-full bg-surface">
                                  <div
                                    className="h-full rounded-full bg-primary transition-all duration-700 ease-out"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </Card>

                    <Card className="p-8">
                      <h3 className="flex items-center gap-2 font-serif text-xl font-semibold">
                        <MapPin className="size-4 text-copper" aria-hidden />
                        Problem-Prone Locations
                      </h3>
                      {locationHotspots.length === 0 ? (
                        <p className="mt-6 text-xs text-muted-foreground">No building hotspots recorded yet.</p>
                      ) : (
                        <ul className="mt-6 flex flex-col divide-y divide-border/35">
                          {locationHotspots.map((loc, i) => (
                            <li
                              key={loc.location}
                              className="flex items-center justify-between py-3.5 text-xs first:pt-0 last:pb-0 sm:text-sm"
                            >
                              <span className="font-medium text-foreground">
                                {i + 1}. {loc.location}
                              </span>
                              <span className="rounded-full bg-accent-soft px-3 py-0.5 font-mono text-xs font-semibold text-copper">
                                {loc.count}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </Card>
                  </div>

                  {/* Department Performance */}
                  <Card className="overflow-hidden">
                    <div className="px-8 py-6">
                      <h3 className="font-serif text-2xl font-semibold">Department Performance</h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Live SLA adherence and resolution velocity across departments.
                      </p>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-surface/45 text-left text-xs text-muted-foreground">
                            <th className="px-8 py-4 font-medium">Department</th>
                            <th className="px-4 py-4 text-right font-medium">Active</th>
                            <th className="px-4 py-4 text-right font-medium">Resolved</th>
                            <th className="px-4 py-4 text-right font-medium">Avg Resolve</th>
                            <th className="px-8 py-4 font-medium">SLA Met</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/35">
                          {visibleDeptMetrics.map((d) => {
                            const barTone = d.sla >= 90 ? 'bg-success' : d.sla >= 80 ? 'bg-warning' : 'bg-danger'
                            return (
                              <tr key={d.name} className="transition-colors hover:bg-surface/30">
                                <td className="px-8 py-5 font-semibold">{d.name}</td>
                                <td className="px-4 py-5 text-right font-mono text-xs">{d.open}</td>
                                <td className="px-4 py-5 text-right font-mono text-xs text-success">{d.resolved}</td>
                                <td className="px-4 py-5 text-right font-mono text-xs text-muted-foreground">
                                  {d.avgHours}h
                                </td>
                                <td className="px-8 py-5">
                                  <div className="flex items-center gap-3">
                                    <div className="h-2 w-28 overflow-hidden rounded-full bg-surface">
                                      <div
                                        className={cn('h-full rounded-full transition-all duration-700', barTone)}
                                        style={{ width: `${d.sla}%` }}
                                      />
                                    </div>
                                    <span className="font-mono text-xs font-semibold">{d.sla}%</span>
                                  </div>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </section>
              </RevealBlock>
            </div>
          )}

          {/* TAB 2: Accountability Monitoring */}
          {tab === 'accountability' && (
            <Card className="overflow-hidden">
              <div className="px-8 py-6">
                <h2 className="font-serif text-2xl font-semibold">Ownership &amp; Delay Monitoring</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Track current owners, SLA delays, and reassign departments in real time.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-surface/45 text-left text-xs text-muted-foreground">
                      <th className="px-8 py-4 font-medium">Complaint</th>
                      <th className="px-4 py-4 font-medium">Owner &amp; Department</th>
                      <th className="px-4 py-4 font-medium">Status &amp; SLA</th>
                      <th className="px-4 py-4 font-medium">Escalation</th>
                      <th className="px-8 py-4 text-right font-medium">Reassign</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/35">
                    {complaints.map((c) => {
                      const delayed = c.status !== 'resolved' && c.hoursElapsed >= c.slaHours
                      return (
                        <tr key={c.id} className={cn('transition-colors hover:bg-surface/30', delayed && 'bg-danger-soft/20')}>
                          <td className="px-8 py-5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-copper">{c.id}</span>
                              <PriorityLabel priority={c.priority} pill />
                            </div>
                            <p className="mt-1.5 text-sm font-semibold">{c.title}</p>
                            <p className="text-xs text-muted-foreground">{c.location}</p>
                          </td>
                          <td className="px-4 py-5 text-xs">
                            <p className="font-semibold">{c.owner}</p>
                            <p className="text-muted-foreground">{c.department}</p>
                          </td>
                          <td className="px-4 py-5 text-xs">
                            <StatusBadge status={c.status} />
                            <p
                              className={cn(
                                'mt-1.5 font-mono text-[11px]',
                                delayed ? 'font-semibold text-danger' : 'text-muted-foreground',
                              )}
                            >
                              {c.hoursElapsed}h / {c.slaHours}h {delayed ? '(Delayed)' : ''}
                            </p>
                          </td>
                          <td className="px-4 py-5">
                            {c.escalationTier > 0 ? (
                              <EscalationBadge tier={c.escalationTier} />
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="px-8 py-5 text-right">
                            {c.status !== 'resolved' ? (
                              <div className="inline-flex items-center gap-2">
                                <select
                                  value={reassignDraft[c.id] ?? c.department}
                                  onChange={(e) =>
                                    setReassignDraft((prev) => ({
                                      ...prev,
                                      [c.id]: e.target.value as DepartmentName,
                                    }))
                                  }
                                  aria-label={`Select department for ${c.id}`}
                                  className="h-9 rounded-xl bg-surface/65 px-3 text-xs outline-none"
                                >
                                  {departmentList.map((d) => (
                                    <option key={d} value={d}>
                                      {d}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => handleReassign(c.id)}
                                  className="h-9 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                                >
                                  Assign
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs font-medium text-success">Closed</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {tab === 'escalations' && <EscalationManagementView />}
          {tab === 'system' && <SystemMonitoringView />}
          {tab === 'reports' && <ReportsGenerationView />}
        </div>
      </SupabaseGate>
    </AppShell>
  )
}
