'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  Bell,
  Building2,
  Check,
  CheckCheck,
  Droplets,
  FileText,
  Loader2,
  MapPin,
  MessageSquare,
  Mic,
  Search,
  ShieldAlert,
  Wifi,
  Zap,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCampus } from '@/lib/store'
import { SupabaseGate } from '@/components/supabase-gate'
import { StudentShell, type StudentSection } from '@/components/student/student-shell'
import { StudentReportFlow } from '@/components/student/student-report-flow'
import { StudentComplaintDetails } from '@/components/student/student-complaint-details'
import { VerifyCampusLocationDialog } from '@/components/student/verify-campus-location'
import { VoiceAssistantDialog } from '@/components/student/voice-assistant-dialog'
import type { Complaint, Status } from '@/lib/types'

type ReportFilter = 'all' | 'open' | 'in_progress' | 'resolved'

const TIMELINE_STAGES: ReadonlyArray<{ key: Status; label: string }> = [
  { key: 'submitted', label: 'Submitted' },
  { key: 'under_review', label: 'Under review' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'resolved', label: 'Resolved' },
]

const STAGE_ORDER: Status[] = ['submitted', 'under_review', 'assigned', 'in_progress', 'resolved']

function getGreetingPrefix() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function getCategoryIcon(department: string, category: string) {
  const key = `${department} ${category}`.toLowerCase()
  if (key.includes('wi-fi') || key.includes('wifi') || key.includes('it') || key.includes('network')) return Wifi
  if (key.includes('electric') || key.includes('light') || key.includes('fan')) return Zap
  if (key.includes('plumb') || key.includes('water')) return Droplets
  if (key.includes('security') || key.includes('fire') || key.includes('safety')) return ShieldAlert
  if (key.includes('hostel')) return Building2
  return FileText
}

function getStatusPillClass(status: Status) {
  if (status === 'resolved') return 'border-[#65D98B]/30 bg-[#65D98B]/15 text-[#65D98B]'
  if (status === 'in_progress') return 'border-[#F2BA49]/30 bg-[#F2BA49]/15 text-[#F2BA49]'
  return 'border-[#D5F64A]/30 bg-[#D5F64A]/12 text-[#D5F64A]'
}

export function StudentDashboard({
  initialOpenNew = false,
  initialOpenVoice = false,
  initialTicketId,
}: {
  initialOpenNew?: boolean
  initialOpenVoice?: boolean
  initialTicketId?: string
}) {
  const {
    complaints,
    notifications,
    currentUser,
    accounts,
    loading,
    createComplaint,
    markNotificationRead,
    markAllNotificationsRead,
  } = useCampus()

  const activeStudent = currentUser?.role === 'student' ? currentUser : accounts.find((a) => a.role === 'student')
  const myComplaints = useMemo(() => {
    if (!activeStudent) return []
    return complaints.filter((c) => c.studentId === activeStudent.id)
  }, [complaints, activeStudent])

  const [greeting, setGreeting] = useState('Good morning')
  const [section, setSection] = useState<StudentSection>(() =>
    initialOpenNew ? 'report' : initialTicketId ? 'details' : 'overview',
  )
  const [reportEmergency, setReportEmergency] = useState(false)
  const [filter, setFilter] = useState<ReportFilter>('all')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string>(initialTicketId ?? '')

  const [voiceGateOpen, setVoiceGateOpen] = useState(initialOpenVoice)
  const [voiceOpen, setVoiceOpen] = useState(false)

  useEffect(() => {
    setGreeting(getGreetingPrefix())
  }, [])

  useEffect(() => {
    const onSelectTicket = (e: Event) => {
      const id = (e as CustomEvent<{ id?: string }>).detail?.id
      if (!id) return
      setSelectedId(id)
      setSection('details')
    }
    window.addEventListener('resolvex:select-ticket', onSelectTicket)
    return () => window.removeEventListener('resolvex:select-ticket', onSelectTicket)
  }, [])

  useEffect(() => {
    if (myComplaints.length > 0 && (!selectedId || !myComplaints.some((c) => c.id === selectedId))) {
      const preferred = myComplaints.find((c) => c.status !== 'resolved') ?? myComplaints[0]
      setSelectedId(preferred.id)
    }
  }, [myComplaints, selectedId])

  const selectedComplaint = myComplaints.find((c) => c.id === selectedId) ?? myComplaints[0]

  const openComplaints = useMemo(
    () => myComplaints.filter((c) => c.status !== 'resolved'),
    [myComplaints],
  )
  const openOnlyCount = myComplaints.filter(
    (c) => c.status !== 'in_progress' && c.status !== 'resolved',
  ).length
  const inProgressCount = myComplaints.filter((c) => c.status === 'in_progress').length
  const resolvedCount = myComplaints.filter((c) => c.status === 'resolved').length

  const resolvedWithHours = useMemo(
    () => myComplaints.filter((c) => typeof c.resolutionHours === 'number'),
    [myComplaints],
  )
  const avgResolutionHours = useMemo(() => {
    if (resolvedWithHours.length === 0) return null
    return Math.round(
      resolvedWithHours.reduce((s, c) => s + (c.resolutionHours ?? 0), 0) / resolvedWithHours.length,
    )
  }, [resolvedWithHours])

  const filteredReports = useMemo(() => {
    return myComplaints.filter((c) => {
      if (filter === 'open' && (c.status === 'resolved' || c.status === 'in_progress')) return false
      if (filter === 'in_progress' && c.status !== 'in_progress') return false
      if (filter === 'resolved' && c.status !== 'resolved') return false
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

  const studentNotifications = notifications.filter(
    (n) => n.recipientRole === 'student' || (activeStudent && n.recipientId === activeStudent.id),
  )
  const unreadCount = studentNotifications.filter((n) => !n.read).length

  const firstName = activeStudent?.name.split(' ')[0] ?? 'Student'

  function openReportFlow(emergency = false) {
    setReportEmergency(emergency)
    setSection('report')
  }

  function openComplaintDetails(id: string) {
    setSelectedId(id)
    setSection('details')
  }

  const pageTitle =
    section === 'overview'
      ? 'Overview'
      : section === 'reports'
        ? 'My reports'
        : section === 'updates'
          ? 'Updates'
          : section === 'report'
            ? 'Report an issue'
            : 'Complaint details'

  const renderActiveComplaintCard = (c: Complaint) => {
    const CatIcon = getCategoryIcon(c.department, c.category)
    const currentIdx = Math.max(0, STAGE_ORDER.indexOf(c.status))
    const fillPct = (currentIdx / (TIMELINE_STAGES.length - 1)) * 100
    const latestRemark = c.remarks[c.remarks.length - 1]
    const latestStage = [...c.timeline].reverse().find((s) => s.done)

    return (
      <button
        key={c.id}
        type="button"
        onClick={() => openComplaintDetails(c.id)}
        className="group w-full rounded-2xl border border-[#303C32] bg-[#19211C] p-5 text-left transition-colors duration-150 hover:border-[#D5F64A]/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#303C32] bg-[#111714] text-[#D5F64A]">
              <CatIcon className="size-4" aria-hidden />
            </span>
            <div>
              <h3 className="text-base font-bold text-[#F5F5ED] transition-colors group-hover:text-[#D5F64A]">
                {c.title}
              </h3>
              <p className="mt-0.5 text-xs text-[#A3ACA5]">
                <span className="font-mono text-[#F5F5ED]/90">#{c.id}</span> · Assigned to{' '}
                {c.owner || c.department} · {c.location}
              </p>
            </div>
          </div>

          <span className={cn('rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize', getStatusPillClass(c.status))}>
            {c.status.replace('_', ' ')}
          </span>
        </div>

        {/* 5-Stage Progress Bar */}
        <div className="mt-5">
          <div className="hidden sm:block">
            <div className="relative mx-7 h-[2px] bg-[#303C32]">
              <div
                className="h-full bg-[#65D98B] transition-all duration-500"
                style={{ width: `${fillPct}%` }}
              />
            </div>
            <div className="-mt-[11px] grid grid-cols-5 gap-2 text-center">
              {TIMELINE_STAGES.map((st, idx) => {
                const done = idx < currentIdx || (c.status === 'resolved' && idx === currentIdx)
                const active = idx === currentIdx && c.status !== 'resolved'
                return (
                  <div key={st.key} className="flex flex-col items-center gap-1.5">
                    <span
                      className={cn(
                        'flex size-5 items-center justify-center rounded-full border text-[10px] font-bold',
                        done
                          ? 'border-[#65D98B] bg-[#65D98B] text-[#111714]'
                          : active
                            ? 'border-[#D5F64A] bg-[#19211C] text-[#D5F64A] ring-4 ring-[#D5F64A]/20'
                            : 'border-[#303C32] bg-[#111714] text-[#A3ACA5]',
                      )}
                    >
                      {done ? <Check className="size-3" strokeWidth={3} aria-hidden /> : ''}
                    </span>
                    <span className={cn('text-[11px]', done || active ? 'font-medium text-[#F5F5ED]' : 'text-[#A3ACA5]')}>
                      {st.label}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[#A3ACA5] sm:hidden">
            <span>Stage: {TIMELINE_STAGES[currentIdx]?.label}</span>
            <span className="font-mono text-[#D5F64A]">{Math.round(fillPct)}%</span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#303C32]/70 pt-3 text-xs text-[#A3ACA5]">
          <span className="truncate">
            Latest: <span className="text-[#F5F5ED]">{latestRemark?.text || latestStage?.label || 'Ticket assigned'}</span>
          </span>
          <span className="shrink-0 font-mono text-[11px]">ETA: {c.estimatedResolutionText}</span>
        </div>
      </button>
    )
  }

  return (
    <StudentShell
      activeSection={section}
      pageTitle={pageTitle}
      openCount={openComplaints.length}
      unreadCount={unreadCount}
      onNavigate={(target) => setSection(target)}
      onEmergencyReport={() => openReportFlow(true)}
      onSelectTicket={openComplaintDetails}
    >
      <SupabaseGate>
        {/* OVERVIEW */}
        {section === 'overview' && (
          <div className="flex flex-col gap-7 animate-in fade-in duration-200">
            {/* Greeting + Primary Actions */}
            <section className="flex flex-col gap-5">
              <div>
                <h2 className="text-[1.85rem] font-bold tracking-[-0.03em] text-[#F5F5ED] sm:text-[2.25rem]">
                  {greeting}, {firstName}.
                </h2>
                <p className="mt-1 text-sm text-[#A3ACA5] sm:text-base">
                  Report issues, track progress, and get updates.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => openReportFlow(false)}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#D5F64A] px-5 text-sm font-semibold text-[#111714] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A]"
                >
                  Report an issue
                  <ArrowRight className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceGateOpen(true)}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#303C32] bg-[#19211C] px-5 text-sm font-medium text-[#F5F5ED] transition-colors duration-150 hover:border-[#D5F64A]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A]"
                >
                  <Mic className="size-4 text-[#D5F64A]" aria-hidden />
                  Talk to ResolveX
                </button>
              </div>
            </section>

            {/* Compact Single Statistics Row */}
            <section
              aria-label="Complaint summary statistics"
              className="grid grid-cols-1 divide-y divide-[#303C32] rounded-2xl border border-[#303C32] bg-[#19211C] sm:grid-cols-3 sm:divide-x sm:divide-y-0"
            >
              <div className="flex items-center justify-between px-5 py-4 sm:block">
                <p className="text-xs font-medium text-[#A3ACA5]">Open</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-3xl font-bold tracking-tight text-[#F5F5ED] tabular-nums">
                    {openOnlyCount}
                  </span>
                  <span className="size-2 rounded-full bg-[#A3ACA5]" aria-hidden />
                </div>
              </div>

              <div className="flex items-center justify-between px-5 py-4 sm:block">
                <p className="text-xs font-medium text-[#A3ACA5]">In progress</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-3xl font-bold tracking-tight text-[#F5F5ED] tabular-nums">
                    {inProgressCount}
                  </span>
                  <span className="size-2 rounded-full bg-[#D5F64A]" aria-hidden />
                </div>
              </div>

              <div className="flex items-center justify-between px-5 py-4 sm:block">
                <p className="text-xs font-medium text-[#A3ACA5]">Resolved</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-3xl font-bold tracking-tight text-[#F5F5ED] tabular-nums">
                    {resolvedCount}
                  </span>
                  <span className="size-2 rounded-full bg-[#65D98B]" aria-hidden />
                </div>
              </div>
            </section>

            {avgResolutionHours !== null && (
              <p className="text-xs text-[#A3ACA5]">
                Average resolution time across your completed reports:{' '}
                <span className="font-mono font-semibold text-[#F5F5ED]">{avgResolutionHours}h</span>
              </p>
            )}

            {/* Active Complaints */}
            <section className="flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-bold tracking-tight text-[#F5F5ED]">
                  Your open reports
                </h3>
                <button
                  type="button"
                  onClick={() => setSection('reports')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#D5F64A] hover:underline"
                >
                  View all
                  <ArrowRight className="size-3.5" aria-hidden />
                </button>
              </div>

              {loading ? (
                <div className="flex items-center gap-3 rounded-2xl border border-[#303C32] bg-[#19211C] p-6 text-sm text-[#A3ACA5]">
                  <Loader2 className="size-4 animate-spin text-[#D5F64A]" aria-hidden />
                  Loading your reports…
                </div>
              ) : openComplaints.length === 0 ? (
                <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#303C32] bg-[#19211C] p-6 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-semibold text-[#F5F5ED]">No open reports right now</p>
                    <p className="mt-1 text-xs text-[#A3ACA5]">
                      Spot an issue on campus? Submit a report with location verification in seconds.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openReportFlow(false)}
                    className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-[#D5F64A] px-4 text-xs font-semibold text-[#111714]"
                  >
                    Report an issue
                    <ArrowRight className="size-3.5" aria-hidden />
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-3.5">
                  {openComplaints.slice(0, 4).map(renderActiveComplaintCard)}
                </div>
              )}
            </section>

            {/* Recent Updates */}
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-bold tracking-tight text-[#F5F5ED]">Recent updates</h3>
                {studentNotifications.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSection('updates')}
                    className="text-xs font-semibold text-[#D5F64A] hover:underline"
                  >
                    All updates
                  </button>
                )}
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#303C32] bg-[#19211C]">
                {studentNotifications.length === 0 ? (
                  <p className="px-5 py-6 text-xs text-[#A3ACA5]">No updates recorded yet.</p>
                ) : (
                  <ul className="divide-y divide-[#303C32]/70">
                    {studentNotifications.slice(0, 5).map((n) => (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => {
                            void markNotificationRead(n.id)
                            if (n.complaintId) openComplaintDetails(n.complaintId)
                          }}
                          className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-[#111714]"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={cn(
                                'size-2 shrink-0 rounded-full',
                                n.read ? 'bg-[#303C32]' : 'bg-[#D5F64A]',
                              )}
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-[#F5F5ED] sm:text-sm">
                                {n.complaintId && (
                                  <span className="mr-1.5 font-mono text-xs text-[#D5F64A]">
                                    #{n.complaintId}
                                  </span>
                                )}
                                {n.message}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[11px] text-[#A3ACA5]">
                            {n.createdAt}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </div>
        )}

        {/* MY REPORTS */}
        {section === 'reports' && (
          <div className="flex flex-col gap-5 animate-in fade-in duration-200">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-[#F5F5ED]">My reports</h2>
                <p className="mt-0.5 text-xs text-[#A3ACA5]">
                  {myComplaints.length} total report{myComplaints.length === 1 ? '' : 's'} submitted from your account
                </p>
              </div>
              <button
                type="button"
                onClick={() => openReportFlow(false)}
                className="inline-flex h-10 items-center gap-2 self-start rounded-xl bg-[#D5F64A] px-4 text-xs font-semibold text-[#111714]"
              >
                Report an issue
                <ArrowRight className="size-3.5" aria-hidden />
              </button>
            </div>

            {/* Filter Tabs + Search */}
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter reports">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'open', label: 'Open' },
                    { id: 'in_progress', label: 'In progress' },
                    { id: 'resolved', label: 'Resolved' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={filter === t.id}
                    onClick={() => setFilter(t.id)}
                    className={cn(
                      'rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                      filter === t.id
                        ? 'border-[#D5F64A] bg-[#D5F64A] text-[#111714]'
                        : 'border-[#303C32] bg-[#19211C] text-[#A3ACA5] hover:text-[#F5F5ED]',
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#A3ACA5]" aria-hidden />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ID, title, location..."
                  aria-label="Search reports"
                  className="h-9 w-full rounded-xl border border-[#303C32] bg-[#101713] pr-3 pl-9 text-xs text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
                />
              </div>
            </div>

            {loading ? (
              <div className="flex items-center gap-3 rounded-2xl border border-[#303C32] bg-[#19211C] p-6 text-sm text-[#A3ACA5]">
                <Loader2 className="size-4 animate-spin text-[#D5F64A]" aria-hidden />
                Loading reports…
              </div>
            ) : filteredReports.length === 0 ? (
              <div className="rounded-2xl border border-[#303C32] bg-[#19211C] p-8 text-center">
                <p className="text-sm font-semibold text-[#F5F5ED]">No matching reports</p>
                <p className="mt-1 text-xs text-[#A3ACA5]">
                  Try another filter or submit a new campus report.
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden overflow-hidden rounded-2xl border border-[#303C32] bg-[#19211C] md:block">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#303C32] bg-[#0A100D]/60 text-[11px] font-semibold text-[#A3ACA5] uppercase">
                      <tr>
                        <th className="px-4 py-3">Ticket ID</th>
                        <th className="px-4 py-3">Issue title</th>
                        <th className="px-4 py-3">Location</th>
                        <th className="px-4 py-3">Department</th>
                        <th className="px-4 py-3">Priority</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Last updated</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#303C32]/70">
                      {filteredReports.map((c) => (
                        <tr
                          key={c.id}
                          onClick={() => openComplaintDetails(c.id)}
                          className="cursor-pointer transition-colors hover:bg-[#111714]"
                        >
                          <td className="px-4 py-3.5 font-mono font-semibold text-[#D5F64A]">#{c.id}</td>
                          <td className="max-w-[240px] truncate px-4 py-3.5 font-semibold text-[#F5F5ED]">
                            {c.title}
                          </td>
                          <td className="px-4 py-3.5 text-[#A3ACA5]">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="size-3 shrink-0" aria-hidden />
                              {c.location}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-[#F5F5ED]">{c.department}</td>
                          <td className="px-4 py-3.5 capitalize text-[#F2BA49]">{c.priority}</td>
                          <td className="px-4 py-3.5">
                            <span className={cn('rounded-full border px-2.5 py-0.5 text-[10px] font-semibold capitalize', getStatusPillClass(c.status))}>
                              {c.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 font-mono text-[11px] text-[#A3ACA5]">
                            {c.remarks[c.remarks.length - 1]?.createdAt ?? c.createdAt}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Compact Cards */}
                <div className="flex flex-col gap-3 md:hidden">
                  {filteredReports.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => openComplaintDetails(c.id)}
                      className="rounded-2xl border border-[#303C32] bg-[#19211C] p-4 text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-[#D5F64A]">#{c.id}</span>
                        <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize', getStatusPillClass(c.status))}>
                          {c.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-bold text-[#F5F5ED]">{c.title}</p>
                      <p className="mt-1 text-xs text-[#A3ACA5]">
                        {c.department} · {c.location}
                      </p>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* UPDATES */}
        {section === 'updates' && (
          <div className="flex flex-col gap-5 animate-in fade-in duration-200">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-[#F5F5ED]">Updates</h2>
                <p className="mt-0.5 text-xs text-[#A3ACA5]">
                  Status transitions, department assignments, and verification alerts
                </p>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllNotificationsRead('student')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#303C32] bg-[#19211C] px-3.5 text-xs font-semibold text-[#D5F64A] hover:border-[#D5F64A]"
                >
                  <CheckCheck className="size-3.5" aria-hidden />
                  Mark all read
                </button>
              )}
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#303C32] bg-[#19211C]">
              {studentNotifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Bell className="size-7 text-[#A3ACA5]" aria-hidden />
                  <p className="mt-2 text-sm font-semibold text-[#F5F5ED]">No notifications yet</p>
                  <p className="mt-1 text-xs text-[#A3ACA5]">
                    Updates on your submitted reports will appear here.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[#303C32]/70">
                  {studentNotifications.map((n) => (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => {
                          void markNotificationRead(n.id)
                          if (n.complaintId) openComplaintDetails(n.complaintId)
                        }}
                        className={cn(
                          'flex w-full items-start justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#111714]',
                          !n.read && 'bg-[#D5F64A]/[0.04]',
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={cn(
                              'mt-1.5 size-2 shrink-0 rounded-full',
                              n.read ? 'bg-[#303C32]' : 'bg-[#D5F64A]',
                            )}
                          />
                          <div>
                            <p className="text-sm font-semibold text-[#F5F5ED]">{n.title}</p>
                            <p className="mt-0.5 text-xs text-[#A3ACA5]">{n.message}</p>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-[#A3ACA5]">
                          {n.createdAt}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* 3-STEP COMPLAINT REPORTING WORKSPACE */}
        {section === 'report' && (
          <StudentReportFlow
            initialEmergency={reportEmergency}
            existingComplaints={myComplaints}
            onCancel={() => setSection('overview')}
            onSubmitComplaint={async (payload) => {
              const id = await createComplaint(payload)
              if (id) setSelectedId(id)
              return id
            }}
            onViewComplaint={(id) => openComplaintDetails(id)}
          />
        )}

        {/* COMPLAINT DETAILS */}
        {section === 'details' && selectedComplaint && (
          <StudentComplaintDetails
            complaint={selectedComplaint}
            onBack={() => setSection('reports')}
          />
        )}

        {/* Existing Voice Assistant Gate & Dialog (Preserved for "Talk to ResolveX" & /student?voice=1) */}
        <VerifyCampusLocationDialog
          open={voiceGateOpen}
          targetLabel="Voice Assistant"
          isEmergency={false}
          onClose={() => setVoiceGateOpen(false)}
          onVerified={() => {
            setVoiceGateOpen(false)
            setVoiceOpen(true)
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
            setSection('details')
          }}
        />
      </SupabaseGate>
    </StudentShell>
  )
}
