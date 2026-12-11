'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import {
  BarChart3,
  Bell,
  CheckCheck,
  ChevronDown,
  FileSpreadsheet,
  Home,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCampus } from '@/lib/store'

export type AdminTab = 'dashboard' | 'accountability' | 'escalations' | 'system' | 'reports'

export function AdminShell({
  activeTab,
  pageTitle,
  openCount,
  escalationCount,
  unreadCount,
  globalSearch,
  onGlobalSearchChange,
  onGlobalSearchSubmit,
  onNavigate,
  onSelectComplaint,
  children,
}: {
  activeTab: AdminTab
  pageTitle: string
  openCount: number
  escalationCount: number
  unreadCount: number
  globalSearch: string
  onGlobalSearchChange: (val: string) => void
  onGlobalSearchSubmit: () => void
  onNavigate: (tab: AdminTab) => void
  onSelectComplaint: (complaintId: string) => void
  children: React.ReactNode
}) {
  const router = useRouter()
  const { currentUser, notifications, logout, markNotificationRead, markAllNotificationsRead } = useCampus()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  const adminUser = currentUser ?? {
    id: '',
    name: 'Admin User',
    email: '',
    role: 'admin' as const,
    isPrincipal: false,
  }

  const adminNotifications = notifications.filter(
    (n) => n.recipientRole === 'admin' || n.recipientRole === 'staff',
  )

  const initials =
    adminUser.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join('')
      .toUpperCase() || 'AD'

  const navItems: {
    id: AdminTab
    label: string
    icon: typeof BarChart3
    badge?: number
    badgeDanger?: boolean
  }[] = [
    { id: 'dashboard', label: 'Executive Overview', icon: BarChart3 },
    { id: 'accountability', label: 'Accountability', icon: Users, badge: openCount > 0 ? openCount : undefined },
    {
      id: 'escalations',
      label: 'Escalations',
      icon: ShieldAlert,
      badge: escalationCount > 0 ? escalationCount : undefined,
      badgeDanger: escalationCount > 0,
    },
    { id: 'system', label: 'System', icon: Settings },
    { id: 'reports', label: 'Reports', icon: FileSpreadsheet },
  ]

  async function handleSignOut() {
    setProfileOpen(false)
    await logout()
    router.push('/login?role=admin')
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
        <nav aria-label="Admin navigation" className="flex flex-col gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = activeTab === item.id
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
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={cn(
                      'size-4 shrink-0',
                      isActive ? 'text-[#111714]' : 'text-[#A3ACA5] group-hover:text-[#F5F5ED]',
                    )}
                    aria-hidden
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums',
                      isActive
                        ? 'bg-[#111714]/15 text-[#111714]'
                        : item.badgeDanger
                          ? 'bg-[#F87171]/15 text-[#F87171]'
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

      {/* Bottom Admin Profile & Home Link */}
      <div className="flex flex-col gap-2 border-t border-[#303C32] pt-4">
        <div className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-[#303C32] bg-[#19211C] text-xs font-bold text-[#D5F64A]">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#F5F5ED]">{adminUser.name}</p>
            <p className="truncate text-[11px] text-[#A3ACA5]">
              {adminUser.isPrincipal ? 'Principal' : 'System Administrator'}
            </p>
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
      <aside className="hidden w-[236px] shrink-0 border-r border-[#303C32] bg-[#0A100D] px-3.5 py-5 lg:sticky lg:top-0 lg:block lg:h-dvh">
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

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#303C32] bg-[#111714]/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-[#303C32] bg-[#19211C] text-[#F5F5ED] lg:hidden"
            >
              <Menu className="size-4" aria-hidden />
            </button>
            <div className="flex items-center gap-2 truncate text-xs sm:text-sm">
              <span className="hidden text-[#A3ACA5] sm:inline">ResolveX Admin</span>
              <span className="hidden text-[#303C32] sm:inline">|</span>
              <span className="truncate font-semibold text-[#F5F5ED]">{pageTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Global Search */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                onGlobalSearchSubmit()
              }}
              className="relative hidden md:block"
            >
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[#A3ACA5]"
                aria-hidden
              />
              <input
                value={globalSearch}
                onChange={(e) => onGlobalSearchChange(e.target.value)}
                placeholder="Search tickets, owners, or departments..."
                aria-label="Global admin search"
                className="h-9 w-64 rounded-[10px] border border-[#303C32] bg-[#101713] pl-8 pr-3 text-xs text-[#F5F5ED] placeholder:text-[#A3ACA5]/80 outline-none transition-colors focus:border-[#D5F64A] lg:w-72"
              />
            </form>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v)
                  setProfileOpen(false)
                }}
                aria-label="Admin notifications"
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
                  <div className="absolute right-0 z-50 mt-2 w-[310px] rounded-xl border border-[#303C32] bg-[#19211C] p-3 shadow-2xl sm:w-[360px]">
                    <div className="mb-2 flex items-center justify-between border-b border-[#303C32] pb-2">
                      <span className="text-xs font-bold text-[#F5F5ED]">Admin &amp; Audit Alerts</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void markAllNotificationsRead('admin')}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D5F64A] hover:underline"
                        >
                          <CheckCheck className="size-3" aria-hidden />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <ul className="max-h-72 space-y-1.5 overflow-y-auto">
                      {adminNotifications.length === 0 ? (
                        <li className="py-6 text-center text-xs text-[#A3ACA5]">No notifications yet.</li>
                      ) : (
                        adminNotifications.slice(0, 10).map((n) => (
                          <li key={n.id}>
                            <button
                              type="button"
                              onClick={() => {
                                void markNotificationRead(n.id)
                                setNotifOpen(false)
                                if (n.complaintId) onSelectComplaint(n.complaintId)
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

            {/* Admin Profile Dropdown */}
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
                  {adminUser.name}
                </span>
                <ChevronDown className="size-3.5 text-[#A3ACA5]" aria-hidden />
              </button>

              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-[#303C32] bg-[#19211C] p-2 shadow-2xl">
                    <div className="border-b border-[#303C32] px-2.5 py-2">
                      <p className="truncate text-xs font-bold text-[#F5F5ED]">{adminUser.name}</p>
                      <p className="truncate text-[11px] text-[#A3ACA5]">
                        {adminUser.isPrincipal ? 'Principal' : 'System Administrator'} · {adminUser.email || 'Admin'}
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
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  )
}
