'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import {
  Bell,
  CheckCheck,
  ChevronDown,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
  Zap,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCampus } from '@/lib/store'

export type StudentSection = 'overview' | 'reports' | 'updates' | 'report' | 'details'

export function StudentShell({
  activeSection,
  pageTitle,
  openCount,
  unreadCount,
  onNavigate,
  onEmergencyReport,
  onSelectTicket,
  children,
}: {
  activeSection: StudentSection
  pageTitle: string
  openCount: number
  unreadCount: number
  onNavigate: (section: 'overview' | 'reports' | 'updates') => void
  onEmergencyReport: () => void
  onSelectTicket: (complaintId: string) => void
  children: React.ReactNode
}) {
  const router = useRouter()
  const { currentUser, notifications, logout, markNotificationRead, markAllNotificationsRead } = useCampus()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  const studentUser = currentUser ?? {
    id: '',
    name: 'Student',
    email: '',
    rollNo: '',
    program: '',
    role: 'student' as const,
  }

  const studentNotifications = notifications.filter(
    (n) => n.recipientRole === 'student' || (studentUser.id && n.recipientId === studentUser.id),
  )

  const initials = studentUser.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase() || 'ST'

  const navItems = [
    { id: 'overview' as const, label: 'Overview', icon: LayoutDashboard, badge: undefined },
    { id: 'reports' as const, label: 'My reports', icon: FileText, badge: openCount > 0 ? openCount : undefined },
    { id: 'updates' as const, label: 'Updates', icon: Bell, badge: unreadCount > 0 ? unreadCount : undefined },
  ]

  async function handleSignOut() {
    setProfileOpen(false)
    await logout()
    router.push('/login?role=student')
    router.refresh()
  }

  const renderSidebarInner = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between px-3 pb-6">
          <Link
            href="/"
            className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D5F64A]"
          >
            <span className="block text-[1.45rem] font-extrabold leading-none tracking-[-0.04em] text-[#F5F5ED]">
              Resolve<span className="text-[#D5F64A]">X</span>
            </span>
            <span className="mt-1.5 block text-[11px] font-medium text-[#A3ACA5]">
              Acropolis Institute
            </span>
          </Link>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation"
              className="flex size-8 items-center justify-center rounded-lg border border-[#303C32] bg-[#19211C] text-[#F5F5ED]"
            >
              <X className="size-4" aria-hidden />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav aria-label="Student navigation" className="flex flex-col gap-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive =
              activeSection === item.id ||
              (item.id === 'reports' && activeSection === 'details')
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id)
                  setMobileNavOpen(false)
                }}
                className={cn(
                  'group relative flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A]',
                  isActive
                    ? 'bg-[#D5F64A]/12 text-[#D5F64A]'
                    : 'text-[#A3ACA5] hover:bg-[#19211C] hover:text-[#F5F5ED]',
                )}
              >
                {isActive && (
                  <span
                    aria-hidden
                    className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full bg-[#D5F64A]"
                  />
                )}
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={cn(
                      'size-4 transition-colors duration-150',
                      isActive ? 'text-[#D5F64A]' : 'text-[#A3ACA5] group-hover:text-[#F5F5ED]',
                    )}
                    aria-hidden
                  />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums',
                      isActive
                        ? 'bg-[#D5F64A] text-[#111714]'
                        : 'bg-[#19211C] text-[#A3ACA5]',
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            )
          })}
        </nav>
      </div>

      {/* Bottom Emergency & Homepage */}
      <div className="flex flex-col gap-1.5 border-t border-[#303C32]/70 pt-4">
        <button
          type="button"
          onClick={() => {
            setMobileNavOpen(false)
            onEmergencyReport()
          }}
          className="flex items-center gap-2.5 rounded-xl border border-[#F2BA49]/30 bg-[#F2BA49]/10 px-3 py-2.5 text-left text-xs font-semibold text-[#F2BA49] transition-colors duration-150 hover:border-[#F2BA49]/60 hover:bg-[#F2BA49]/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2BA49]"
        >
          <Zap className="size-4 shrink-0" aria-hidden />
          <span>Emergency report</span>
        </button>

        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#A3ACA5] transition-colors duration-150 hover:bg-[#19211C] hover:text-[#F5F5ED]"
        >
          <Home className="size-3.5" aria-hidden />
          <span>Back to homepage</span>
        </Link>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-dvh bg-[#111714] font-[family-name:var(--font-geist-sans)] text-[#F5F5ED]">
      {/* Desktop Left Sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-[232px] shrink-0 border-r border-[#303C32] bg-[#0A100D] px-3.5 py-6 lg:block">
        {renderSidebarInner(false)}
      </aside>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <>
            <motion.div
              aria-hidden
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMobileNavOpen(false)}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
            />
            <motion.aside
              aria-label="Mobile student navigation"
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="fixed inset-y-0 left-0 z-50 w-[250px] border-r border-[#303C32] bg-[#0A100D] px-3.5 py-6 lg:hidden"
            >
              {renderSidebarInner(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Minimal 64px Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#303C32] bg-[#111714]/95 px-4 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="flex size-9 items-center justify-center rounded-lg border border-[#303C32] bg-[#19211C] text-[#F5F5ED] lg:hidden"
            >
              <Menu className="size-4" aria-hidden />
            </button>
            <h1 className="text-sm font-semibold tracking-tight text-[#F5F5ED] sm:text-base">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Notification Bell + Dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={notifOpen}
                onClick={() => {
                  setProfileOpen(false)
                  setNotifOpen((v) => !v)
                }}
                className="relative flex size-9 items-center justify-center rounded-xl border border-[#303C32] bg-[#19211C] text-[#F5F5ED] transition-colors duration-150 hover:border-[#D5F64A]/60"
              >
                <Bell className="size-4" aria-hidden />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex min-w-4 items-center justify-center rounded-full bg-[#D5F64A] px-1 font-mono text-[10px] font-bold text-[#111714]">
                    {unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <>
                    <div
                      aria-hidden
                      className="fixed inset-0 z-40"
                      onClick={() => setNotifOpen(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 z-50 mt-2 w-[min(340px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[#303C32] bg-[#19211C] shadow-[0_20px_50px_-16px_rgba(0,0,0,0.85)]"
                    >
                      <div className="flex items-center justify-between border-b border-[#303C32] px-4 py-3">
                        <span className="text-xs font-bold text-[#F5F5ED]">
                          Notifications ({unreadCount} unread)
                        </span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={() => void markAllNotificationsRead('student')}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D5F64A] hover:underline"
                          >
                            <CheckCheck className="size-3" aria-hidden />
                            Mark all read
                          </button>
                        )}
                      </div>
                      <ul className="max-h-72 divide-y divide-[#303C32]/70 overflow-y-auto">
                        {studentNotifications.length === 0 ? (
                          <li className="px-4 py-6 text-center text-xs text-[#A3ACA5]">
                            No updates yet.
                          </li>
                        ) : (
                          studentNotifications.slice(0, 8).map((n) => (
                            <li key={n.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  void markNotificationRead(n.id)
                                  setNotifOpen(false)
                                  if (n.complaintId) onSelectTicket(n.complaintId)
                                }}
                                className={cn(
                                  'flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-[#111714]',
                                  !n.read && 'bg-[#D5F64A]/[0.05]',
                                )}
                              >
                                <span
                                  className={cn(
                                    'mt-1.5 size-1.5 shrink-0 rounded-full',
                                    n.read ? 'bg-[#303C32]' : 'bg-[#D5F64A]',
                                  )}
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-semibold text-[#F5F5ED]">
                                    {n.title}
                                  </p>
                                  <p className="mt-0.5 line-clamp-2 text-[11px] text-[#A3ACA5]">
                                    {n.message}
                                  </p>
                                  <p className="mt-1 font-mono text-[10px] text-[#A3ACA5]/80">
                                    {n.createdAt}
                                  </p>
                                </div>
                              </button>
                            </li>
                          ))
                        )}
                      </ul>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={profileOpen}
                onClick={() => {
                  setNotifOpen(false)
                  setProfileOpen((v) => !v)
                }}
                className="flex items-center gap-2.5 rounded-xl border border-[#303C32] bg-[#19211C] py-1.5 pr-2.5 pl-1.5 text-left transition-colors duration-150 hover:border-[#D5F64A]/60"
              >
                <span className="flex size-7 items-center justify-center rounded-lg bg-[#D5F64A]/15 text-xs font-bold text-[#D5F64A]">
                  {initials}
                </span>
                <span className="hidden sm:block">
                  <span className="block text-xs font-semibold leading-tight text-[#F5F5ED]">
                    {studentUser.name}
                  </span>
                  <span className="block text-[10px] leading-tight text-[#A3ACA5]">
                    Student
                  </span>
                </span>
                <ChevronDown className="size-3.5 text-[#A3ACA5]" aria-hidden />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <>
                    <div
                      aria-hidden
                      className="fixed inset-0 z-40"
                      onClick={() => setProfileOpen(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-[#303C32] bg-[#19211C] p-3 shadow-[0_20px_50px_-16px_rgba(0,0,0,0.85)]"
                    >
                      <div className="border-b border-[#303C32] pb-2.5">
                        <p className="truncate text-xs font-bold text-[#F5F5ED]">{studentUser.name}</p>
                        {studentUser.email && (
                          <p className="truncate text-[11px] text-[#A3ACA5]">{studentUser.email}</p>
                        )}
                        {(studentUser.rollNo || studentUser.program) && (
                          <p className="mt-1 font-mono text-[10px] text-[#D5F64A]">
                            {[studentUser.rollNo, studentUser.program].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </div>

                      <div className="mt-2 flex flex-col gap-1">
                        <Link
                          href="/"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[#A3ACA5] transition-colors hover:bg-[#111714] hover:text-[#F5F5ED]"
                        >
                          <Home className="size-3.5" aria-hidden />
                          Homepage
                        </Link>
                        <button
                          type="button"
                          onClick={() => void handleSignOut()}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[#F87171] transition-colors hover:bg-[#F87171]/10"
                        >
                          <LogOut className="size-3.5" aria-hidden />
                          Sign out
                        </button>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Main Workspace Body */}
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 pb-24 sm:px-8 sm:py-8 lg:pb-12">
          {children}
        </main>
      </div>
    </div>
  )
}
