'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Check,
  CheckCircle2,
  Clock,
  Eye,
  HelpCircle,
  History,
  Inbox,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  Star,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { StaffWorkRecommendation } from '@/lib/intelligence/engine'
import { departmentList } from '@/lib/resolver'
import { useCampus } from '@/lib/store'
import { priorityMeta, type Complaint, type DepartmentName } from '@/lib/types'
import { AiInsightsPanel } from '@/components/ai-insights-panel'
import { AppShell, type NavItem } from '@/components/app-shell'
import { Card, EscalationBadge, PageHeader, PriorityLabel, Stat, StatusBadge } from '@/components/cas-ui'
import { CountUpNumber, RevealBlock, TiltSurface } from '@/components/motion-primitives'
import { SupabaseGate } from '@/components/supabase-gate'
import { ResolverPanel, type PlanState } from '@/components/staff/resolver-panel'

type StaffTab = 'command' | 'alerts' | 'history'

export function StaffQueue({ initialTicketId }: { initialTicketId?: string }) {
  const {
    complaints,
    currentUser,
    accounts,
    acceptComplaint,
    updateComplaintStatus,
    addComplaintRemark,
    requestComplaintInfo,
  } = useCampus()

  const activeStaff = currentUser?.role === 'staff' ? currentUser : accounts.find((a) => a.role === 'staff')
  const staffName = activeStaff?.name ?? 'Department Staff'

  const [tab, setTab] = useState<StaffTab>('command')
  const [selectedDept, setSelectedDept] = useState<DepartmentName | 'All'>('All')
  const [selectedId, setSelectedId] = useState<string>(initialTicketId ?? '')
  const [plans, setPlans] = useState<Record<string, PlanState>>({})
  const [recommendation, setRecommendation] = useState<StaffWorkRecommendation | null>(null)
  const [remarkText, setRemarkText] = useState('')
  const [infoQuestion, setInfoQuestion] = useState('')
  const [resolutionNote, setResolutionNote] = useState('')

  const openTickets = useMemo(() => complaints.filter((c) => c.status !== 'resolved'), [complaints])
  const resolvedTickets = useMemo(() => complaints.filter((c) => c.status === 'resolved'), [complaints])

  const priorityQueue = useMemo(() => {
    return openTickets
      .filter((t) => selectedDept === 'All' || t.department === selectedDept)
      .sort((a, b) => {
        if (a.escalationTier !== b.escalationTier) return b.escalationTier - a.escalationTier
        if (a.isEmergency !== b.isEmergency) return a.isEmergency ? -1 : 1
        return priorityMeta[a.priority].rank - priorityMeta[b.priority].rank
      })
  }, [openTickets, selectedDept])

  const criticalCount = useMemo(
    () => openTickets.filter((t) => t.priority === 'critical' || t.isEmergency).length,
    [openTickets],
  )

  const todaysPriorityCount = useMemo(
    () => openTickets.filter((t) => t.priority === 'critical' || t.priority === 'high' || t.isEmergency).length,
    [openTickets],
  )

  const escalationAlerts = useMemo(
    () =>
      openTickets.filter(
        (t) => t.escalationTier > 0 || t.hoursElapsed >= t.slaHours || t.hoursElapsed >= t.slaHours * 0.75,
      ),
    [openTickets],
  )

  useEffect(() => {
    if (priorityQueue.length > 0 && (!selectedId || !priorityQueue.some((t) => t.id === selectedId))) {
      setSelectedId(priorityQueue[0].id)
    }
  }, [priorityQueue, selectedId])

  const selectedTicket = priorityQueue.find((t) => t.id === selectedId) ?? priorityQueue[0]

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
    if (selectedTicket && !plans[selectedTicket.id]) {
      loadPlan(selectedTicket)
    }
  }, [selectedTicket, plans, loadPlan])

  useEffect(() => {
    if (openTickets.length === 0) return
    let cancelled = false
    fetch('/api/staff/recommend', { method: 'POST' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d && d.recommendedTicketId) setRecommendation(d)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [openTickets.length])

  const avgRating = useMemo(() => {
    const rated = resolvedTickets.filter((t) => t.feedback?.staffRating)
    if (rated.length === 0) return null
    const sum = rated.reduce((s, t) => s + (t.feedback?.staffRating ?? 0), 0)
    return (sum / rated.length).toFixed(1)
  }, [resolvedTickets])

  const assignedIssuesCount = useMemo(
    () =>
      openTickets.filter(
        (t) => t.acceptedByStaff || t.status === 'assigned' || t.status === 'in_progress',
      ).length,
    [openTickets],
  )

  const navItems: NavItem[] = [
    { id: 'command', label: 'Mission Control', icon: Inbox, badge: openTickets.length },
    { id: 'alerts', label: 'SLA Breaches', icon: ShieldAlert, badge: escalationAlerts.length },
    { id: 'history', label: 'Work History', icon: History, badge: resolvedTickets.length },
  ]

  function handleSelectTicket(id: string) {
    setSelectedId(id)
    setTab('command')
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      document.getElementById('staff-active-ticket')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  async function handleRemarkSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedTicket || !remarkText.trim()) return
    await addComplaintRemark(selectedTicket.id, staffName, 'staff', remarkText)
    setRemarkText('')
  }

  async function handleInfoSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedTicket || !infoQuestion.trim()) return
    await requestComplaintInfo(selectedTicket.id, staffName, infoQuestion)
    setInfoQuestion('')
  }

  return (
    <AppShell
      role="staff"
      navItems={navItems}
      activeTab={tab}
      onTabChange={(id) => setTab(id as StaffTab)}
      onSelectComplaint={(cid) => {
        setSelectedDept('All')
        handleSelectTicket(cid)
      }}
    >
      <SupabaseGate>
        <div className="flex flex-col gap-12">
          <PageHeader
            eyebrow={`Mission Control · ${activeStaff?.department ?? 'Campus Operations'}`}
            title={`Dispatch Workspace, ${staffName.split(' ')[0]}`}
            description="Focus on today's high-priority repairs, respond to upcoming SLA breaches, and act on live AI field recommendations."
          />

          {/* 4 Spacious Mission Control Stats */}
          <div className="grid grid-cols-2 gap-x-8 gap-y-8 border-y border-border/40 py-8 lg:grid-cols-4 lg:divide-x lg:divide-border/40">
            <Stat
              label="Today's Work"
              value={<CountUpNumber value={todaysPriorityCount} />}
              hint={`${openTickets.length} active in priority queue`}
            />
            <div className="lg:pl-8">
              <Stat
                label="Critical Issues"
                value={<CountUpNumber value={criticalCount} />}
                tone={criticalCount > 0 ? 'danger' : 'success'}
                hint="Immediate safety & emergency focus"
              />
            </div>
            <div className="lg:pl-8">
              <Stat
                label="Assigned Issues"
                value={<CountUpNumber value={assignedIssuesCount} />}
                tone={escalationAlerts.length > 0 ? 'warning' : 'success'}
                hint={`${escalationAlerts.length} SLA alert${escalationAlerts.length === 1 ? '' : 's'} active`}
              />
            </div>
            <div className="lg:pl-8">
              <Stat
                label="Resolution Statistics"
                value={avgRating ? `${resolvedTickets.length} · ${avgRating}★` : `${resolvedTickets.length} solved`}
                tone="copper"
                hint={avgRating ? 'Solved tickets & avg student rating' : 'Student feedback pending first close'}
              />
            </div>
          </div>

          {/* Department Queue Pills */}
          <div className="flex flex-wrap items-center gap-2.5" role="tablist" aria-label="Department Queue Filter">
            <button
              type="button"
              role="tab"
              aria-selected={selectedDept === 'All'}
              onClick={() => setSelectedDept('All')}
              className={cn(
                'rounded-full px-4 py-2 text-xs font-medium transition-all',
                selectedDept === 'All'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-surface/65 text-muted-foreground hover:bg-surface hover:text-foreground',
              )}
            >
              All Departments ({openTickets.length})
            </button>
            {departmentList.map((dept) => {
              const count = openTickets.filter((c) => c.department === dept).length
              return (
                <button
                  key={dept}
                  type="button"
                  role="tab"
                  aria-selected={selectedDept === dept}
                  onClick={() => setSelectedDept(dept)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-all',
                    selectedDept === dept
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'bg-surface/65 text-muted-foreground hover:bg-surface hover:text-foreground',
                  )}
                >
                  {dept}
                  {count > 0 && <span className="tabular-nums opacity-75">({count})</span>}
                </button>
              )
            })}
          </div>

          {/* TAB 1: Calm 2-Zone Mission Control Workspace */}
          {tab === 'command' && (
            <div className="grid items-start gap-8 lg:grid-cols-12">
              {/* LEFT: Today's Priority Tasks & Department Queue */}
              <div className="flex flex-col gap-3.5 lg:sticky lg:top-24 lg:col-span-4">
                <div className="flex items-center justify-between px-1">
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
                    Priority Queue ({priorityQueue.length})
                  </p>
                  {escalationAlerts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setTab('alerts')}
                      className="text-[11px] font-semibold text-danger hover:underline"
                    >
                      {escalationAlerts.length} SLA alert{escalationAlerts.length === 1 ? '' : 's'}
                    </button>
                  )}
                </div>

                <Card className="overflow-hidden">
                  {priorityQueue.length === 0 ? (
                    <p className="p-8 text-center text-sm text-muted-foreground">Department queue is clear.</p>
                  ) : (
                    <ul className="divide-y divide-border/35">
                      {priorityQueue.map((t) => {
                        const active = selectedTicket?.id === t.id
                        const overdue = t.hoursElapsed >= t.slaHours || t.escalationTier > 0
                        const dueSoon = !overdue && t.hoursElapsed >= t.slaHours * 0.75
                        return (
                          <li key={t.id}>
                            <button
                              type="button"
                              onClick={() => handleSelectTicket(t.id)}
                              className={cn(
                                'relative flex w-full flex-col gap-2 px-6 py-5 text-left transition-colors hover:bg-surface/45',
                                active && 'bg-surface/75',
                              )}
                            >
                              {active && (
                                <span
                                  aria-hidden
                                  className="absolute top-3 bottom-3 left-0 w-1 rounded-r-full bg-copper"
                                />
                              )}
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-xs font-semibold text-copper">{t.id}</span>
                                <PriorityLabel priority={t.priority} pill />
                              </div>
                              <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                                {t.title}
                              </p>
                              <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>{t.department}</span>
                                {overdue ? (
                                  <span className="font-semibold text-danger">SLA Breached</span>
                                ) : dueSoon ? (
                                  <span className="font-semibold text-warning">SLA Due Soon</span>
                                ) : (
                                  <span className="tabular-nums">
                                    {t.hoursElapsed}h / {t.slaHours}h
                                  </span>
                                )}
                              </div>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </Card>
              </div>

              {/* RIGHT: Primary Focus + Secondary AI Insights & Technician Guide */}
              <div id="staff-active-ticket" className="flex scroll-mt-24 flex-col gap-8 lg:col-span-8">
                {/* PRIMARY FOCUS: Active Dispatch Ticket */}
                <div>
                  <p className="mb-3.5 text-[11px] font-semibold tracking-[0.16em] text-copper uppercase">
                    Primary Focus · Active Dispatch Ticket
                  </p>
                  {selectedTicket ? (
                    <TiltSurface intensity={1.1}>
                      <Card className="p-7 sm:p-9">
                        <div className="flex flex-col gap-7">
                          <div className="flex flex-col gap-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <span className="rounded-full bg-surface px-3 py-1 font-mono text-xs font-semibold text-copper">
                                  {selectedTicket.id}
                                </span>
                                <PriorityLabel priority={selectedTicket.priority} pill />
                                <EscalationBadge tier={selectedTicket.escalationTier} />
                              </div>
                              <StatusBadge status={selectedTicket.status} size="lg" />
                            </div>

                            <h2 className="font-serif text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
                              {selectedTicket.title}
                            </h2>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                              {selectedTicket.location} · Reported by {selectedTicket.submittedBy} (
                              {selectedTicket.studentRollNo})
                            </p>
                          </div>

                          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                            {selectedTicket.description}
                          </p>

                          {selectedTicket.reopenReason && (
                            <p className="rounded-2xl bg-danger-soft/75 px-5 py-3.5 text-xs text-danger">
                              <strong>Reopened by Student:</strong> {selectedTicket.reopenReason}
                            </p>
                          )}

                          {selectedTicket.imageDataUrl && (
                            <div className="grid gap-4 rounded-2xl bg-surface/40 p-4 sm:grid-cols-2 sm:items-start">
                              <div className="overflow-hidden rounded-xl bg-card">
                                <img
                                  src={selectedTicket.imageDataUrl}
                                  alt={selectedTicket.imageName ?? 'Student evidence'}
                                  className="max-h-64 w-full object-cover"
                                />
                                {selectedTicket.imageName && (
                                  <p className="px-3.5 py-2 text-[11px] text-muted-foreground">
                                    Attachment · {selectedTicket.imageName}
                                  </p>
                                )}
                              </div>

                              <div className="flex flex-col gap-3 rounded-xl bg-card/90 p-4 text-xs">
                                <p className="text-[11px] font-semibold tracking-[0.14em] text-copper uppercase">
                                  Photo Evidence Review
                                </p>

                                {selectedTicket.photoEvidenceReview?.status === 'verified' ? (
                                  <>
                                    <div className="flex flex-wrap gap-2">
                                      <span
                                        className={cn(
                                          'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                                          selectedTicket.photoEvidenceReview.relevance === 'Supports the report'
                                            ? 'bg-success-soft text-success'
                                            : selectedTicket.photoEvidenceReview.relevance === 'Partially supports the report'
                                              ? 'bg-accent-soft text-copper'
                                              : selectedTicket.photoEvidenceReview.relevance === 'Doesn’t show the reported issue'
                                                ? 'bg-warning-soft text-warning'
                                                : 'bg-surface text-muted-foreground',
                                        )}
                                      >
                                        <Eye className="size-3" aria-hidden />
                                        {selectedTicket.photoEvidenceReview.relevance}
                                      </span>
                                      <span
                                        className={cn(
                                          'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                                          selectedTicket.photoEvidenceReview.imageIntegrity ===
                                            'No obvious signs of alteration'
                                            ? 'bg-success-soft text-success'
                                            : selectedTicket.photoEvidenceReview.imageIntegrity ===
                                                'Possible alteration — staff review'
                                              ? 'bg-warning-soft text-warning'
                                              : 'bg-surface text-muted-foreground',
                                        )}
                                      >
                                        <ShieldCheck className="size-3" aria-hidden />
                                        {selectedTicket.photoEvidenceReview.imageIntegrity}
                                      </span>
                                    </div>

                                    <p className="leading-relaxed text-foreground">
                                      {selectedTicket.photoEvidenceReview.visibleObservations}
                                    </p>

                                    <p className="leading-relaxed text-muted-foreground">
                                      <strong className="text-foreground">Reason:</strong>{' '}
                                      {selectedTicket.photoEvidenceReview.reason}
                                    </p>

                                    {selectedTicket.photoEvidenceReview.suggestedNextStep && (
                                      <p className="rounded-lg bg-surface/70 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
                                        <strong className="text-foreground">Suggested next step:</strong>{' '}
                                        {selectedTicket.photoEvidenceReview.suggestedNextStep}
                                      </p>
                                    )}
                                  </>
                                ) : (
                                  <div className="flex flex-col gap-2">
                                    <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                                      Awaiting staff review
                                    </span>
                                    <p className="leading-relaxed text-muted-foreground">
                                      No server-verified AI photo review is attached to this upload. Please inspect the
                                      image directly on site or in queue.
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {/* SLA & Status Progression */}
                          <div className="flex flex-col gap-4 rounded-2xl bg-surface/50 p-6">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
                                Workflow Dispatch Controls
                              </p>
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums text-navy">
                                <Clock className="size-3.5 text-copper" aria-hidden />
                                {selectedTicket.hoursElapsed}h elapsed of {selectedTicket.slaHours}h SLA
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-2.5">
                              {!selectedTicket.acceptedByStaff && (
                                <button
                                  type="button"
                                  onClick={() => acceptComplaint(selectedTicket.id, staffName)}
                                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-info px-5 text-xs font-semibold text-white transition-colors hover:bg-info/90"
                                >
                                  <Check className="size-3.5" aria-hidden />
                                  Accept Ticket
                                </button>
                              )}
                              {selectedTicket.status !== 'in_progress' && (
                                <button
                                  type="button"
                                  onClick={() => updateComplaintStatus(selectedTicket.id, 'in_progress', staffName)}
                                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-warning-soft px-5 text-xs font-semibold text-warning transition-colors hover:bg-warning/20"
                                >
                                  Start Work (In Progress)
                                </button>
                              )}
                            </div>

                            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
                              <input
                                value={resolutionNote}
                                onChange={(e) => setResolutionNote(e.target.value)}
                                placeholder="Resolution summary before closing..."
                                className="h-11 flex-1 rounded-xl bg-card px-4 text-xs outline-none ring-1 ring-border/40 focus:ring-2 focus:ring-primary"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  await updateComplaintStatus(
                                    selectedTicket.id,
                                    'resolved',
                                    staffName,
                                    resolutionNote || 'Issue repaired and verified on site.',
                                  )
                                  setResolutionNote('')
                                }}
                                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-success px-6 text-xs font-semibold text-white transition-colors hover:bg-success/90"
                              >
                                <CheckCircle2 className="size-4" aria-hidden />
                                Mark Resolved
                              </button>
                            </div>
                          </div>

                          {/* Remarks & Student Clarification */}
                          <div className="grid gap-5 sm:grid-cols-2">
                            <form onSubmit={handleRemarkSubmit} className="flex flex-col gap-2.5 rounded-2xl bg-surface/40 p-5">
                              <label htmlFor="staff-remark" className="flex items-center gap-1.5 text-xs font-semibold">
                                <MessageSquare className="size-3.5 text-copper" aria-hidden />
                                Post Field Remark
                              </label>
                              <input
                                id="staff-remark"
                                value={remarkText}
                                onChange={(e) => setRemarkText(e.target.value)}
                                placeholder="Share progress update..."
                                className="h-10 rounded-xl bg-card px-3.5 text-xs outline-none ring-1 ring-border/35 focus:ring-2 focus:ring-primary"
                              />
                              <button
                                type="submit"
                                className="h-9 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                              >
                                Post Remark
                              </button>
                            </form>

                            <form onSubmit={handleInfoSubmit} className="flex flex-col gap-2.5 rounded-2xl bg-surface/40 p-5">
                              <label htmlFor="staff-info" className="flex items-center gap-1.5 text-xs font-semibold">
                                <HelpCircle className="size-3.5 text-warning" aria-hidden />
                                Request Student Info
                              </label>
                              <input
                                id="staff-info"
                                value={infoQuestion}
                                onChange={(e) => setInfoQuestion(e.target.value)}
                                placeholder="Ask for room / location detail..."
                                className="h-10 rounded-xl bg-card px-3.5 text-xs outline-none ring-1 ring-border/35 focus:ring-2 focus:ring-warning"
                              />
                              <button
                                type="submit"
                                className="h-9 rounded-xl bg-warning-soft px-4 text-xs font-semibold text-warning transition-colors hover:bg-warning/20"
                              >
                                Request Info
                              </button>
                            </form>
                          </div>

                          {selectedTicket.remarks.length > 0 && (
                            <div className="flex flex-col gap-2.5">
                              <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
                                Activity Log
                              </p>
                              <ul className="flex flex-col gap-2.5">
                                {selectedTicket.remarks.map((r) => (
                                  <li key={r.id} className="rounded-2xl bg-surface/45 px-5 py-3.5 text-xs">
                                    <div className="flex justify-between gap-2">
                                      <span className="font-semibold text-foreground">{r.author}</span>
                                      <span className="text-[11px] text-muted-foreground">{r.createdAt}</span>
                                    </div>
                                    <p className="mt-1 leading-relaxed text-muted-foreground">{r.text}</p>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </Card>
                    </TiltSurface>
                  ) : (
                    <Card className="p-12 text-center text-sm text-muted-foreground">
                      Select an issue from the Department Queue on the left.
                    </Card>
                  )}
                </div>

                {/* SECONDARY FOCUS 1: AI Work Recommendations */}
                {recommendation && recommendation.recommendedTicketId && (
                  <RevealBlock>
                    <AiInsightsPanel
                      eyebrow="AI Recommendations"
                      headline={recommendation.headline}
                      subtext={recommendation.rationale}
                      confidencePct={selectedTicket ? Math.round((selectedTicket.aiConfidence ?? 0.92) * 100) : 92}
                      action={
                        selectedTicket?.id !== recommendation.recommendedTicketId ? (
                          <button
                            type="button"
                            onClick={() => handleSelectTicket(recommendation.recommendedTicketId)}
                            className="rounded-xl bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                          >
                            Focus {recommendation.recommendedTicketId}
                          </button>
                        ) : undefined
                      }
                      metrics={[
                        {
                          label: 'Safety Assessment',
                          value: recommendation.safetyRiskDetected
                            ? 'Detected safety risk'
                            : 'Standard operational risk',
                          tone: recommendation.safetyRiskDetected ? 'danger' : 'default',
                        },
                        {
                          label: 'Estimated Impact',
                          value: `${recommendation.estimatedImpactStudents} students`,
                          tone: 'copper',
                        },
                        {
                          label: 'Suggested Dispatch Order',
                          value: recommendation.suggestedOrder.join(' -> ') || recommendation.recommendedTicketId,
                        },
                      ]}
                    />
                  </RevealBlock>
                )}

                {/* SECONDARY FOCUS 2: Technician Field Guide */}
                {selectedTicket && (
                  <RevealBlock delayMs={70}>
                    <ResolverPanel
                      ticket={selectedTicket}
                      staffName={staffName}
                      planState={plans[selectedTicket.id] ?? { status: 'idle' }}
                      onLoadPlan={() => loadPlan(selectedTicket)}
                    />
                  </RevealBlock>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Upcoming SLA Breaches & Escalations */}
          {tab === 'alerts' && (
            <Card className="overflow-hidden">
              <div className="px-8 py-6">
                <h2 className="font-serif text-2xl font-semibold text-danger">
                  Upcoming SLA Breaches &amp; Escalations
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Tickets approaching SLA deadlines (&gt;=75% elapsed) or escalated under 24h / 48h / 72h policy.
                </p>
              </div>
              <ul className="divide-y divide-border/35">
                {escalationAlerts.length === 0 ? (
                  <li className="px-8 py-16 text-center text-sm text-muted-foreground">
                    All open tickets are operating comfortably within SLA limits.
                  </li>
                ) : (
                  escalationAlerts.map((t) => {
                    const isOverdue = t.hoursElapsed >= t.slaHours
                    return (
                      <li
                        key={t.id}
                        className="flex flex-col justify-between gap-4 px-8 py-6 transition-colors hover:bg-surface/35 sm:flex-row sm:items-center"
                      >
                        <div className="flex flex-col gap-1.5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-mono text-xs font-semibold text-copper">{t.id}</span>
                            <PriorityLabel priority={t.priority} pill />
                            <EscalationBadge tier={t.escalationTier} />
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-semibold',
                                isOverdue ? 'bg-danger-soft text-danger' : 'bg-warning-soft text-warning',
                              )}
                            >
                              <Clock className="size-3" aria-hidden />
                              {isOverdue
                                ? `Overdue (${t.hoursElapsed}h vs ${t.slaHours}h)`
                                : `Due Soon (${t.hoursElapsed}h / ${t.slaHours}h)`}
                            </span>
                          </div>
                          <p className="text-sm font-semibold sm:text-base">{t.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {t.department} · Owner: {t.owner} · {t.location}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSelectTicket(t.id)}
                          className="shrink-0 self-start rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 sm:self-auto"
                        >
                          Inspect in Queue
                        </button>
                      </li>
                    )
                  })
                )}
              </ul>
            </Card>
          )}

          {/* TAB 3: Work History */}
          {tab === 'history' && (
            <Card className="overflow-hidden">
              <div className="px-8 py-6">
                <h2 className="font-serif text-2xl font-semibold">Resolved Work History &amp; Ratings</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Completed tickets, turnaround time vs SLA, and verified student feedback.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-surface/45 text-left text-xs text-muted-foreground">
                      <th className="px-8 py-4 font-medium">Ticket</th>
                      <th className="px-4 py-4 font-medium">Department</th>
                      <th className="px-4 py-4 font-medium">Resolution Time</th>
                      <th className="px-4 py-4 font-medium">Verification</th>
                      <th className="px-8 py-4 font-medium">Student Rating</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/35">
                    {resolvedTickets.map((t) => (
                      <tr key={t.id} className="transition-colors hover:bg-surface/30">
                        <td className="px-8 py-5">
                          <span className="font-mono text-xs font-semibold text-copper">{t.id}</span>
                          <p className="mt-0.5 font-medium">{t.title}</p>
                          <p className="text-xs text-muted-foreground">{t.location}</p>
                        </td>
                        <td className="px-4 py-5 text-xs">
                          <p className="font-semibold">{t.department}</p>
                          <p className="text-muted-foreground">{t.owner}</p>
                        </td>
                        <td className="px-4 py-5 text-xs tabular-nums">
                          <span className="font-semibold">{t.resolutionHours ?? 12}h</span>
                          <span className="block text-muted-foreground">SLA: {t.slaHours}h</span>
                        </td>
                        <td className="px-4 py-5 text-xs">
                          <span
                            className={cn(
                              'inline-flex rounded-full px-3 py-1 font-semibold',
                              t.verificationStatus === 'confirmed'
                                ? 'bg-success-soft text-success'
                                : 'bg-warning-soft text-warning',
                            )}
                          >
                            {t.verificationStatus === 'confirmed' ? 'Verified Solved' : 'Awaiting Student'}
                          </span>
                        </td>
                        <td className="px-8 py-5 text-xs">
                          {t.feedback ? (
                            <div>
                              <p className="inline-flex items-center gap-1 font-semibold text-copper">
                                <Star className="size-3.5 fill-copper text-copper" aria-hidden />
                                {t.feedback.staffRating}/5 · {t.feedback.resolutionSatisfaction}
                              </p>
                              <p className="mt-0.5 text-muted-foreground">{t.feedback.serviceQualityFeedback}</p>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">Pending rating</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      </SupabaseGate>
    </AppShell>
  )
}
