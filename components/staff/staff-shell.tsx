'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCampus } from '@/lib/store'

export type StaffSection = 'overview' | 'tickets' | 'updates' | 'resolved' | 'details' | 'resolve'

export function StaffShell({
  activeSection,
  pageTitle,
  assignedCount,
  unreadCount,
  resolvedCount,
  onNavigate,
  onSelectTicket,
  children,
}: {
  activeSection: StaffSection
  pageTitle: string
  assignedCount: number
  unreadCount: number
  resolvedCount: number
  onNavigate: (section: 'overview' | 'tickets' | 'updates' | 'resolved') => void
  onSelectTicket: (complaintId: string) => void
  children: React.ReactNode
}) {
  const router = useRouter()
  const { currentUser, notifications, logout, markNotificationRead, markAllNotificationsRead } = useCampus()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  const staffUser = currentUser ?? {
    id: '',
    name: 'Department Staff',
    email: '',
    department: 'Campus Operations' as const,
    role: 'staff' as const,
  }

  const staffNotifications = notifications.filter(
    (n) => n.recipientRole === 'staff' && (!n.recipientId || !staffUser.id || n.recipientId === staffUser.id),
  )

  const initials =
    staffUser.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join('')
      .toUpperCase() || 'ST'

  const navItems = [
    { id: 'overview' as const, label: 'Overview', icon: LayoutDashboard, badge: undefined },
    { id: 'tickets' as const, label: 'Assigned tickets', icon: ClipboardList, badge: assignedCount > 0 ? assignedCount : undefined },
    { id: 'updates' as const, label: 'Updates', icon: Bell, badge: unreadCount > 0 ? unreadCount : undefined },
    { id: 'resolved' as const, label: 'Resolved', icon: CheckCircle2, badge: resolvedCount > 0 ? resolvedCount : undefined },
  ]

  async function handleSignOut() {
    setProfileOpen(false)
    await logout()
    router.push('/login?role=staff')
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
        <nav aria-label="Staff navigation" className="flex flex-col gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive =
              activeSection === item.id ||
              (item.id === 'tickets' && (activeSection === 'details' || activeSection === 'resolve'))
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id)
                  setMobileNavOpen(false)
                }}
                className={cn(
                  'group relative flex items-center justify-between rounded-[10px] px-3 py-2.5 text-sm font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A]',
                  isActive
                    ? 'bg-[#D5F64A] text-[#111714]'
                    : 'text-[#A3ACA5] hover:bg-[#19211C] hover:text-[#F5F5ED]',
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={cn(
                      'size-4 shrink-0',
                      isActive ? 'text-[#111714]' : 'text-[#A3ACA5] group-hover:text-[#F5F5ED]',
                    )}
                    aria-hidden
                  />
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums',
                      isActive ? 'bg-[#111714]/15 text-[#111714]' : 'bg-[#19211C] text-[#A3ACA5]',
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

      {/* Bottom Staff Profile & Home Link */}
      <div className="flex flex-col gap-2 border-t border-[#303C32] pt-4">
        <div className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-[#303C32] bg-[#19211C] text-xs font-bold text-[#D5F64A]">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#F5F5ED]">{staffUser.name}</p>
            <p className="truncate text-[11px] text-[#A3ACA5]">Staff</p>
          </div>
        </div>
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-xs font-medium text-[#A3ACA5] transition-colors hover:bg-[#19211C] hover:text-[#F5F5ED]"
        >
          <Home className="size-3.5 shrink-0" aria-hidden />
          Homepage
        </Link>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-dvh w-full bg-[#111714] font-[family-name:var(--font-geist-sans)] text-[#F5F5ED]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[232px] shrink-0 border-r border-[#303C32] bg-[#0A100D] px-3.5 py-5 lg:sticky lg:top-0 lg:block lg:h-dvh">
        {renderSidebarInner(false)}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMobileNavOpen(false)}
              className="absolute inset-0 bg-black/65 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 h-full w-[260px] border-r border-[#303C32] bg-[#0A100D] px-4 py-5"
            >
              {renderSidebarInner(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#303C32] bg-[#111714]/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="flex size-9 items-center justify-center rounded-lg border border-[#303C32] bg-[#19211C] text-[#F5F5ED] lg:hidden"
            >
              <Menu className="size-4" aria-hidden />
            </button>
            <span className="text-sm font-semibold text-[#F5F5ED]">{pageTitle}</span>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v)
                  setProfileOpen(false)
                }}
                aria-label="Staff notifications"
                className="relative flex size-9 items-center justify-center rounded-lg border border-[#303C32] bg-[#19211C] text-[#F5F5ED] transition-colors hover:border-[#D5F64A]/50"
              >
                <Bell className="size-4" aria-hidden />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-[#D5F64A] text-[10px] font-bold text-[#111714]">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 z-50 mt-2 w-[310px] rounded-xl border border-[#303C32] bg-[#19211C] p-3 shadow-2xl sm:w-[350px]">
                    <div className="mb-2 flex items-center justify-between border-b border-[#303C32] pb-2">
                      <span className="text-xs font-bold text-[#F5F5ED]">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void markAllNotificationsRead('staff')}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D5F64A] hover:underline"
                        >
                          <CheckCheck className="size-3" aria-hidden />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <ul className="max-h-72 space-y-1.5 overflow-y-auto">
                      {staffNotifications.length === 0 ? (
                        <li className="py-6 text-center text-xs text-[#A3ACA5]">No notifications yet.</li>
                      ) : (
                        staffNotifications.slice(0, 8).map((n) => (
                          <li key={n.id}>
                            <button
                              type="button"
                              onClick={() => {
                                void markNotificationRead(n.id)
                                setNotifOpen(false)
                                if (n.complaintId) onSelectTicket(n.complaintId)
                              }}
                              className={cn(
                                'w-full rounded-lg border p-2.5 text-left text-xs transition-colors',
                                n.read
                                  ? 'border-transparent bg-[#101713]/60 text-[#A3ACA5] hover:border-[#303C32]'
                                  : 'border-[#D5F64A]/25 bg-[#101713] text-[#F5F5ED]',
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate font-semibold">{n.title}</span>
                                {!n.read && <span className="size-1.5 shrink-0 rounded-full bg-[#D5F64A]" />}
                              </div>
                              <p className="mt-1 line-clamp-2 text-[11px] text-[#A3ACA5]">{n.message}</p>
                            </button>
                          </li>
                        ))
                      )}
                    </ul>
                  </div>
                </>
              )}
            </div>

            {/* Staff Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v)
                  setNotifOpen(false)
                }}
                className="flex items-center gap-2 rounded-lg border border-[#303C32] bg-[#19211C] px-2.5 py-1.5 text-xs transition-colors hover:border-[#D5F64A]/50"
              >
                <span className="flex size-6 items-center justify-center rounded-full bg-[#D5F64A]/15 text-[11px] font-bold text-[#D5F64A]">
                  {initials}
                </span>
                <span className="hidden max-w-[130px] truncate font-semibold text-[#F5F5ED] sm:inline">
                  {staffUser.name}
                </span>
                <ChevronDown className="size-3.5 text-[#A3ACA5]" aria-hidden />
              </button>

              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-[#303C32] bg-[#19211C] p-2 shadow-2xl">
                    <div className="border-b border-[#303C32] px-2.5 py-2">
                      <p className="truncate text-xs font-bold text-[#F5F5ED]">{staffUser.name}</p>
                      <p className="truncate text-[11px] text-[#A3ACA5]">
                        {staffUser.department ?? 'Staff'} · {staffUser.email || 'Staff Portal'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="mt-1.5 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#F87171] transition-colors hover:bg-[#F87171]/10"
                    >
                      <LogOut className="size-3.5" aria-hidden />
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  )
}
