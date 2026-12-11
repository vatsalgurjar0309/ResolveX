'use client'

import { useEffect, useMemo, useState } from 'react'
import { Bell, CheckCircle2, ClipboardList, Mic, Plus, Search, ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCampus } from '@/lib/store'
import { AiInsightsPanel } from '@/components/ai-insights-panel'
import { AppShell, type NavItem } from '@/components/app-shell'
import { Card, PageHeader, PriorityLabel, Stat, StatusBadge } from '@/components/cas-ui'
import { CountUpNumber, LayeredCardStack, RevealBlock, TiltSurface } from '@/components/motion-primitives'
import { SupabaseGate } from '@/components/supabase-gate'
import { ComplaintTimeline } from '@/components/student/complaint-timeline'
import { NewComplaintDialog } from '@/components/student/new-complaint-dialog'
import { VoiceAssistantDialog } from '@/components/student/voice-assistant-dialog'

type StudentTab = 'overview' | 'notifications'
type FilterMode = 'all' | 'active' | 'verify' | 'resolved'

function getGreetingPrefix() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good Morning'
  if (hour < 17) return 'Good Afternoon'
  return 'Good Evening'
}

export function StudentDashboard({
  initialOpenNew = false,
  initialOpenVoice = false,
}: {
  initialOpenNew?: boolean
  initialOpenVoice?: boolean
}) {
  const {
    complaints,
    notifications,
    currentUser,
    accounts,
    createComplaint,
    markNotificationRead,
    markAllNotificationsRead,
  } = useCampus()

  const activeStudent = currentUser?.role === 'student' ? currentUser : accounts.find((a) => a.role === 'student')
  const myComplaints = useMemo(() => {
    if (!activeStudent) return []
    return complaints.filter((c) => c.studentId === activeStudent.id)
  }, [complaints, activeStudent])

  const [greeting, setGreeting] = useState('Good Morning')
  const [tab, setTab] = useState<StudentTab>('overview')
  const [filter, setFilter] = useState<FilterMode>('all')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string>('')
  const [dialogOpen, setDialogOpen] = useState(initialOpenNew)
  const [voiceOpen, setVoiceOpen] = useState(initialOpenVoice)
  const [dialogEmergency, setDialogEmergency] = useState(false)

  useEffect(() => {
    setGreeting(getGreetingPrefix())
  }, [])

  useEffect(() => {
    if (myComplaints.length > 0 && (!selectedId || !myComplaints.some((c) => c.id === selectedId))) {
      const preferred = myComplaints.find((c) => c.status !== 'resolved') ?? myComplaints[0]
      setSelectedId(preferred.id)
    }
  }, [myComplaints, selectedId])

  const selected = myComplaints.find((c) => c.id === selectedId) ?? myComplaints[0]

  const filtered = useMemo(() => {
    return myComplaints.filter((c) => {
      if (filter === 'active' && c.status === 'resolved') return false
      if (filter === 'resolved' && c.status !== 'resolved') return false
      if (filter === 'verify' && !(c.status === 'resolved' && c.verificationStatus === 'pending')) return false
      if (search.trim()) {
        const q = search.toLowerCase()
        return (
          c.id.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q) ||
          c.department.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [myComplaints, filter, search])

  const activeCount = myComplaints.filter((c) => c.status !== 'resolved').length
  const resolvedCount = myComplaints.filter((c) => c.status === 'resolved').length
  const pendingVerificationCount = myComplaints.filter(
    (c) => c.status === 'resolved' && c.verificationStatus === 'pending',
  ).length

  const resolvedWithHoursCount = useMemo(
    () => myComplaints.filter((c) => typeof c.resolutionHours === 'number').length,
    [myComplaints],
  )

  const avgResolutionHours = useMemo(() => {
    const resolvedWithHours = myComplaints.filter((c) => typeof c.resolutionHours === 'number')
    if (resolvedWithHours.length === 0) return 0
    return Math.round(
      resolvedWithHours.reduce((s, c) => s + (c.resolutionHours ?? 0), 0) / resolvedWithHours.length,
    )
  }, [myComplaints])

  const campusHealthScore = useMemo(() => {
    if (complaints.length === 0) return 100
    const escalated = complaints.filter((c) => c.escalationTier > 0 && c.status !== 'resolved').length
    const criticalOpen = complaints.filter((c) => c.priority === 'critical' && c.status !== 'resolved').length
    return Math.max(48, Math.min(99, 98 - escalated * 5 - criticalOpen * 3))
  }, [complaints])

  const campusHealthLabel =
    complaints.length === 0
      ? 'Ready'
      : campusHealthScore >= 85
        ? 'Excellent'
        : campusHealthScore >= 70
          ? 'Stable'
          : 'Active Response'

  const studentNotifications = notifications.filter(
    (n) => n.recipientRole === 'student' || (activeStudent && n.recipientId === activeStudent.id),
  )
  const unreadNotifs = studentNotifications.filter((n) => !n.read).length

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: ClipboardList, badge: activeCount },
    { id: 'notifications', label: 'Updates', icon: Bell, badge: unreadNotifs },
  ]

  function openNewComplaint(emergency: boolean) {
    setDialogEmergency(emergency)
    setDialogOpen(true)
  }

  function handleSelectIssue(id: string) {
    setSelectedId(id)
    setTab('overview')
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      document.getElementById('active-issue-hero')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const firstName = activeStudent?.name.split(' ')[0] ?? 'Student'

  return (
    <AppShell
      role="student"
      navItems={navItems}
      activeTab={tab}
      onTabChange={(id) => setTab(id as StudentTab)}
      onSelectComplaint={handleSelectIssue}
      mobilePrimaryAction={
        <div className="flex w-full items-center gap-2">
          <button
            type="button"
            onClick={() => openNewComplaint(true)}
            className="inline-flex h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-danger-soft px-2.5 text-[11px] font-semibold text-danger transition-colors active:scale-[0.98]"
          >
            <ShieldAlert className="size-3.5" aria-hidden />
            SOS
          </button>
          <button
            type="button"
            onClick={() => setVoiceOpen(true)}
            className="inline-flex h-11 flex-[1.6] items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-sm transition-colors active:scale-[0.98]"
          >
            <Mic className="size-4 text-[#f2be9a]" aria-hidden />
            Talk To Resolvex
          </button>
          <button
            type="button"
            onClick={() => openNewComplaint(false)}
            className="inline-flex h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-surface px-2.5 text-[11px] font-semibold text-foreground transition-colors active:scale-[0.98]"
          >
            <Plus className="size-3.5" aria-hidden />
            Form
          </button>
        </div>
      }
    >
      <SupabaseGate>
        <div className="flex flex-col gap-14">
          {/* Editorial Hero Area */}
          <PageHeader
            eyebrow={`Student Portal · ${activeStudent?.rollNo ?? 'Acropolis'}`}
            title={`${greeting}, ${firstName}`}
            description="Follow your active issue in real time, review automated AI routing intelligence, and verify completed fixes."
            action={
              <div className="hidden items-center gap-3 lg:flex">
                <button
                  type="button"
                  onClick={() => openNewComplaint(true)}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-danger-soft px-4 text-xs font-semibold text-danger transition-colors hover:bg-danger hover:text-white"
                >
                  <ShieldAlert className="size-4" aria-hidden />
                  Emergency Report
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceOpen(true)}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent-soft px-5 text-xs font-semibold text-copper transition-colors hover:bg-copper hover:text-white"
                >
                  <Mic className="size-4" aria-hidden />
                  Talk To Resolvex
                </button>
                <button
                  type="button"
                  onClick={() => openNewComplaint(false)}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
                >
                  <Plus className="size-4" aria-hidden />
                  Report an Issue
                </button>
              </div>
            }
          />

          {/* 4 Spacious Hero Metrics (zero card boxes) */}
          <div className="grid grid-cols-2 gap-x-8 gap-y-8 border-y border-border/40 py-8 lg:grid-cols-4 lg:divide-x lg:divide-border/40">
            <Stat
              label="Active Issues"
              value={<CountUpNumber value={activeCount} />}
              hint="Tracked across 5 live stages"
            />
            <div className="lg:pl-8">
              <Stat
                label="Resolved Issues"
                value={<CountUpNumber value={resolvedCount} />}
                tone="success"
                hint={pendingVerificationCount > 0 ? `${pendingVerificationCount} awaiting confirmation` : 'All verified'}
              />
            </div>
            <div className="lg:pl-8">
              <Stat
                label="Average Resolution Time"
                value={resolvedWithHoursCount > 0 ? <CountUpNumber value={avgResolutionHours} suffix="h" /> : '—'}
                tone="copper"
                hint={resolvedWithHoursCount > 0 ? 'Campus SLA benchmark: 24h' : 'Calculated upon resolution'}
              />
            </div>
            <div className="lg:pl-8">
              <Stat
                label="Campus Health Status"
                value={<CountUpNumber value={campusHealthScore} suffix="/100" />}
                tone={campusHealthScore >= 85 ? 'success' : 'copper'}
                hint={`Operational status: ${campusHealthLabel}`}
              />
            </div>
          </div>

          {pendingVerificationCount > 0 && tab === 'overview' && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-success-soft/55 px-6 py-4">
              <div className="flex items-center gap-3 text-sm">
                <CheckCircle2 className="size-5 text-success" aria-hidden />
                <span>
                  <strong>{pendingVerificationCount}</strong> resolved issue awaits your confirmation &amp; staff rating.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const verifyIssue = myComplaints.find(
                    (c) => c.status === 'resolved' && c.verificationStatus === 'pending',
                  )
                  if (verifyIssue) handleSelectIssue(verifyIssue.id)
                  setFilter('verify')
                }}
                className="rounded-xl bg-success px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-success/90"
              >
                Confirm Fix
              </button>
            </div>
          )}

          {tab === 'notifications' ? (
            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-4 px-8 py-6">
                <div>
                  <h2 className="font-serif text-2xl font-semibold">Live Status Updates</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Assignment, progress, info requests, and resolution alerts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => markAllNotificationsRead('student')}
                  className="rounded-xl bg-surface px-4 py-2 text-xs font-semibold transition-colors hover:bg-surface/80"
                >
                  Mark all read
                </button>
              </div>
              <ul className="divide-y divide-border/35">
                {studentNotifications.length === 0 ? (
                  <li className="px-8 py-16 text-center text-sm text-muted-foreground">No updates yet.</li>
                ) : (
                  studentNotifications.map((n) => (
                    <li
                      key={n.id}
                      className={cn(
                        'flex flex-col justify-between gap-4 px-8 py-5 transition-colors sm:flex-row sm:items-center',
                        !n.read && 'bg-accent-soft/35',
                      )}
                    >
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          {!n.read && <span className="size-2 rounded-full bg-copper" aria-hidden />}
                          <span className="text-sm font-semibold">{n.title}</span>
                          <span className="text-xs text-muted-foreground">· {n.createdAt}</span>
                        </div>
                        <p className="text-xs leading-relaxed text-muted-foreground">{n.message}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id)
                          handleSelectIssue(n.complaintId)
                        }}
                        className="shrink-0 self-start rounded-xl bg-surface px-4 py-2 text-xs font-semibold transition-colors hover:bg-surface/80 sm:self-auto"
                      >
                        Open {n.complaintId}
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </Card>
          ) : (
            <>
              {/* PRIMARY FOCUS: Current Active Issue Visual Hero */}
              {myComplaints.length === 0 ? (
                <Card className="p-9 text-center sm:p-12">
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-copper uppercase">
                    ResolveX Campus Intake Ready
                  </p>
                  <h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
                    No active complaints logged yet
                  </h2>
                  <p className="mx-auto mt-2.5 max-w-md text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    Speak naturally in English, Hindi, or Hinglish using Talk To ResolveX or submit a written complaint
                    with optional photo evidence.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setVoiceOpen(true)}
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent-soft px-5 text-xs font-semibold text-copper transition-colors hover:bg-copper hover:text-white"
                    >
                      <Mic className="size-4" aria-hidden />
                      Talk To ResolveX
                    </button>
                    <button
                      type="button"
                      onClick={() => openNewComplaint(false)}
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                    >
                      <Plus className="size-4" aria-hidden />
                      Report an Issue
                    </button>
                  </div>
                </Card>
              ) : null}

              {selected && (
                <section id="active-issue-hero" aria-label="Current active issue" className="scroll-mt-24">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold tracking-[0.16em] text-copper uppercase">
                      Primary Focus · Current Active Issue
                    </p>
                    <span className="text-xs text-muted-foreground">
                      Updated {selected.timeline.findLast?.((t) => t.done)?.at ?? selected.createdAt}
                    </span>
                  </div>

                  <LayeredCardStack>
                    <TiltSurface intensity={1.3}>
                      <Card className="p-7 sm:p-10">
                        <ComplaintTimeline complaint={selected} />
                      </Card>
                    </TiltSurface>
                  </LayeredCardStack>
                </section>
              )}

              {/* SECONDARY FOCUS 1: AI Resolution Insights */}
              {selected && (
                <RevealBlock>
                  <section aria-label="AI Resolution Insights" className="flex flex-col gap-4">
                    <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
                      Intelligence Brief · AI Resolution Insights
                    </p>
                    {(() => {
                      const activeQueue = myComplaints.filter((c) => c.status !== 'resolved')
                      const queueIdx = activeQueue.findIndex((c) => c.id === selected.id)
                      const queuePositionLabel =
                        selected.status === 'resolved'
                          ? 'Completed'
                          : queueIdx >= 0
                            ? `${queueIdx + 1} of ${activeQueue.length}`
                            : `1 of ${Math.max(1, activeQueue.length)}`

                      const statusTextMap = {
                        submitted: 'Complaint Logged · Queued for Triage',
                        under_review: 'Under Department Review',
                        assigned: 'Technician Assigned',
                        in_progress: 'Technician En Route / In Progress',
                        resolved:
                          selected.verificationStatus === 'confirmed'
                            ? 'Verified & Closed'
                            : 'Resolved · Awaiting Confirmation',
                      } as const

                      const confPct = Math.round((selected.aiConfidence ?? 0.92) * 100)
                      const riskLabel =
                        selected.priority === 'critical'
                          ? 'Critical'
                          : selected.priority === 'high'
                            ? 'High'
                            : selected.priority === 'medium'
                              ? 'Medium'
                              : 'Low'

                      return (
                        <AiInsightsPanel
                          eyebrow="AI Resolution Insights"
                          headline={selected.aiSummary || `High likelihood of ${selected.category.toLowerCase()}`}
                          subtext={selected.aiReasoning}
                          confidencePct={confPct}
                          observations={
                            selected.selfHelp.length > 0 && selected.status !== 'resolved'
                              ? selected.selfHelp.map((tip) => `Recommended precaution: ${tip}`)
                              : undefined
                          }
                          metrics={[
                            {
                              label: 'AI Confidence Score',
                              value: `${confPct}% (${confPct >= 88 ? 'High' : 'Moderate'})`,
                              tone: 'success',
                            },
                            {
                              label: 'Resolution Prediction',
                              value: selected.estimatedResolutionText,
                              tone: 'copper',
                            },
                            {
                              label: 'Risk Assessment',
                              value: `${riskLabel} Risk`,
                              tone:
                                selected.priority === 'critical' || selected.priority === 'high'
                                  ? 'danger'
                                  : 'default',
                            },
                            {
                              label: 'Similar Incidents',
                              value: `${selected.similarReportsCount ?? 0} related incidents`,
                            },
                            {
                              label: 'Current Queue Position',
                              value: queuePositionLabel,
                            },
                            {
                              label: 'Current Stage',
                              value: statusTextMap[selected.status],
                            },
                          ]}
                        />
                      )
                    })()}
                  </section>
                </RevealBlock>
              )}

              {/* SECONDARY FOCUS 2: Recent Complaints */}
              <RevealBlock delayMs={80}>
                <section aria-label="Recent complaints" className="flex flex-col gap-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h2 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
                        Recent Complaints
                      </h2>
                      <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                        Select any record below to bring its live timeline into focus above.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div role="tablist" aria-label="Filter complaints" className="flex rounded-xl bg-surface p-1">
                        {(
                          [
                            { id: 'all', label: 'All' },
                            { id: 'active', label: 'Active' },
                            { id: 'verify', label: 'Confirm Fix' },
                            { id: 'resolved', label: 'Resolved' },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            role="tab"
                            aria-selected={filter === f.id}
                            onClick={() => setFilter(f.id)}
                            className={cn(
                              'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                              filter === f.id
                                ? 'bg-card text-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground',
                            )}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>

                      <div className="relative">
                        <Search
                          className="pointer-events-none absolute top-1/2 left-3.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                          aria-hidden
                        />
                        <input
                          type="search"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Search issues..."
                          className="h-9 w-full rounded-xl bg-card pr-3 pl-9 text-xs shadow-sm outline-none ring-1 ring-border/35 focus:ring-2 focus:ring-primary sm:w-52"
                        />
                      </div>
                    </div>
                  </div>

                  <Card className="overflow-hidden">
                    {filtered.length === 0 ? (
                      <div className="px-8 py-14 text-center text-sm text-muted-foreground">
                        No complaints match your current filter.
                      </div>
                    ) : (
                      <ul className="divide-y divide-border/35">
                        {filtered.map((c) => {
                          const isSelected = selected?.id === c.id
                          return (
                            <li key={c.id}>
                              <button
                                type="button"
                                onClick={() => handleSelectIssue(c.id)}
                                className={cn(
                                  'flex w-full flex-col justify-between gap-4 px-6 py-5 text-left transition-all duration-200 hover:bg-surface/45 sm:flex-row sm:items-center sm:px-8 sm:py-6',
                                  isSelected && 'bg-surface/70',
                                )}
                              >
                                <div className="flex min-w-0 flex-col gap-1.5">
                                  <div className="flex flex-wrap items-center gap-2.5">
                                    <span className="font-mono text-xs font-semibold text-copper">{c.id}</span>
                                    <PriorityLabel priority={c.priority} pill />
                                    <span className="text-xs text-muted-foreground">{c.department}</span>
                                    {c.infoRequested && (
                                      <span className="rounded-full bg-warning-soft px-2.5 py-0.5 text-[11px] font-semibold text-warning">
                                        Reply Requested
                                      </span>
                                    )}
                                  </div>
                                  <p className="truncate text-sm font-semibold text-foreground sm:text-base">{c.title}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {c.location} · Owner: {c.owner} · {c.createdAt}
                                  </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-3">
                                  <StatusBadge status={c.status} />
                                </div>
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </Card>
                </section>
              </RevealBlock>
            </>
          )}
        </div>

        <NewComplaintDialog
          open={dialogOpen}
          initialEmergency={dialogEmergency}
          onClose={() => setDialogOpen(false)}
          onSwitchToVoice={() => setVoiceOpen(true)}
          onSubmitComplaint={async (payload) => {
            const newId = await createComplaint(payload)
            if (newId) setSelectedId(newId)
            setFilter('all')
            setTab('overview')
            setDialogOpen(false)
          }}
        />

        <VoiceAssistantDialog
          open={voiceOpen}
          onClose={() => setVoiceOpen(false)}
          onSubmitComplaint={async (payload) => {
            const newId = await createComplaint(payload)
            if (newId) setSelectedId(newId)
            return newId
          }}
          onCompletedTicket={(cid) => {
            setSelectedId(cid)
            setFilter('all')
            setTab('overview')
          }}
        />
      </SupabaseGate>
    </AppShell>
  )
}
