'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertTriangle, Bell, CheckCheck, Home, Lock, LogOut } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Logo } from '@/components/logo'
import { SiteFooter } from '@/components/footer'
import { useCampus } from '@/lib/store'
import type { UserRole } from '@/lib/types'

export interface NavItem {
  id: string
  label: string
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  badge?: number
}

const roleDisplayName: Record<UserRole, string> = {
  student: 'Student Workspace',
  staff: 'Staff Mission Control',
  admin: 'Executive Console',
}

export function AppShell({
  role,
  navItems,
  activeTab,
  onTabChange,
  onSelectComplaint,
  mobilePrimaryAction,
  children,
}: {
  role: UserRole
  navItems: NavItem[]
  activeTab: string
  onTabChange: (tabId: string) => void
  onSelectComplaint?: (complaintId: string) => void
  mobilePrimaryAction?: React.ReactNode
  children: React.ReactNode
}) {
  const router = useRouter()
  const { currentUser, notifications, logout, markNotificationRead, markAllNotificationsRead } = useCampus()
  const [notifOpen, setNotifOpen] = useState(false)

  const displayUser = currentUser ?? {
    id: '',
    name: 'Authenticated User',
    role,
    email: '',
    program: '',
    department: undefined,
    title: '',
  }

  const roleNotifications = notifications.filter(
    (n) =>
      n.recipientRole === role ||
      n.recipientRole === 'all' ||
      (role === 'student' && n.recipientId === displayUser.id),
  )
  const unreadCount = roleNotifications.filter((n) => !n.read).length

  const initials = displayUser.name
    .replace(/^(Dr\.|Prof\.|Er\.|Col\.)\s+/i, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase()

  const userSubtitle =
    role === 'student'
      ? displayUser.rollNo ?? 'Student'
      : role === 'staff'
        ? `${displayUser.department ?? 'Campus'} Dept`
        : displayUser.title ?? 'Principal / Admin'

  async function handleSignOut() {
    await logout()
    router.push(`/login?role=${role}`)
    router.refresh()
  }

  return (
    <div className="flex min-h-dvh bg-background">
      {/* Slim Linear / Notion / Arc-inspired Editorial Sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-border/50 bg-[#f1ebe0] px-3.5 py-7 text-foreground lg:flex">
        <Link href="/" className="group flex items-center gap-2.5 px-2.5">
          <Logo className="size-7 border-primary/15 bg-primary text-primary-foreground transition-transform duration-200 group-hover:scale-105" />
          <div className="flex flex-col leading-none">
            <span className="font-serif text-base font-semibold tracking-wide text-foreground">
              RESOLVE<span className="text-copper">X</span>
            </span>
            <span className="mt-0.5 text-[9px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
              Acropolis
            </span>
          </div>
        </Link>

        <div className="mt-7 px-2.5">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] text-copper uppercase">
            <Lock className="size-3" aria-hidden />
            {roleDisplayName[role]}
          </span>
        </div>

        <nav aria-label="Primary" className="mt-4 flex flex-col gap-1">
          {navItems.map((item) => {
            const active = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group relative flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] transition-all duration-200',
                  active
                    ? 'bg-card font-semibold text-foreground shadow-[0_6px_18px_-6px_rgba(19,38,56,0.12)]'
                    : 'text-muted-foreground hover:bg-card/55 hover:text-foreground',
                )}
              >
                {active && (
                  <span
                    aria-hidden
                    className="absolute top-2 bottom-2 left-0.5 w-0.5 rounded-full bg-copper"
                  />
                )}
                <span className="flex items-center gap-2.5">
                  <item.icon
                    className={cn(
                      'size-4 stroke-[1.75] transition-colors',
                      active ? 'text-copper' : 'text-muted-foreground group-hover:text-foreground',
                    )}
                    aria-hidden
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums',
                      active ? 'bg-accent-soft text-copper' : 'bg-surface text-muted-foreground',
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="mt-auto flex flex-col gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-card/55 hover:text-foreground"
          >
            <Home className="size-3.5 stroke-[1.75]" aria-hidden />
            Landing Overview
          </Link>

          <div className="flex items-center justify-between gap-2 border-t border-border/50 px-2 pt-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                aria-hidden
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground"
              >
                {initials || 'RX'}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">{displayUser.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">{userSubtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign out"
              className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
            >
              <LogOut className="size-3.5" aria-hidden />
              <span className="sr-only">Sign out</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Solid Top Header Bar */}
        <header className="sticky top-0 z-30 border-b border-border/45 bg-background">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-10">
            <div className="flex items-center gap-2.5 lg:hidden">
              <Link href="/" className="flex items-center gap-2">
                <Logo className="size-7 border-primary/15 bg-primary text-primary-foreground" />
                <span className="font-serif text-sm font-semibold tracking-wide">
                  RESOLVE<span className="text-copper">X</span>
                </span>
              </Link>
            </div>

            <div className="hidden items-center gap-2.5 text-xs text-muted-foreground lg:flex">
              <span>Acropolis Institute of Technology</span>
              <span aria-hidden className="text-border">·</span>
              <span className="font-medium text-foreground/80">{roleDisplayName[role]}</span>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-expanded={notifOpen}
                  aria-label="Live notifications"
                  className="relative inline-flex h-9 items-center gap-2 rounded-full bg-card px-4 text-xs font-medium shadow-[0_4px_14px_-6px_rgba(19,38,56,0.12)] transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_18px_-6px_rgba(19,38,56,0.16)]"
                >
                  <Bell className="size-3.5 text-primary" aria-hidden />
                  <span className="hidden sm:inline">Notifications</span>
                  {unreadCount > 0 && (
                    <span className="flex size-4 items-center justify-center rounded-full bg-copper text-[10px] font-semibold text-white tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-border/60 bg-card shadow-[0_24px_54px_-16px_rgba(19,38,56,0.22)] sm:w-96">
                    <div className="flex items-center justify-between border-b border-border/50 px-5 py-3.5">
                      <p className="text-xs font-semibold tracking-wider uppercase">Live Updates</p>
                      <button
                        type="button"
                        onClick={() => markAllNotificationsRead(role)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-copper hover:underline"
                      >
                        <CheckCheck className="size-3.5" aria-hidden />
                        Clear unread
                      </button>
                    </div>
                    <ul className="max-h-80 divide-y divide-border/45 overflow-y-auto">
                      {roleNotifications.length === 0 ? (
                        <li className="px-5 py-10 text-center text-xs text-muted-foreground">You are all caught up.</li>
                      ) : (
                        roleNotifications.slice(0, 10).map((n) => (
                          <li key={n.id}>
                            <button
                              type="button"
                              onClick={() => {
                                markNotificationRead(n.id)
                                onSelectComplaint?.(n.complaintId)
                                setNotifOpen(false)
                              }}
                              className={cn(
                                'flex w-full flex-col gap-1 px-5 py-3.5 text-left transition-colors hover:bg-surface/45',
                                !n.read && 'bg-accent-soft/35',
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 text-xs font-semibold">
                                  {n.kind === 'emergency' && <AlertTriangle className="size-3.5 text-danger" aria-hidden />}
                                  {n.title}
                                </span>
                                {!n.read && <span className="size-1.5 rounded-full bg-copper" aria-hidden />}
                              </div>
                              <p className="text-xs leading-relaxed text-muted-foreground">{n.message}</p>
                              <p className="text-[11px] text-muted-foreground/75">{n.createdAt}</p>
                            </button>
                          </li>
                        ))
                      )}
                    </ul>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-surface/75 px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-surface"
              >
                <LogOut className="size-3.5 text-muted-foreground" aria-hidden />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </div>

          {/* Mobile Section Tabs Strip */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-border/40 px-5 py-2 lg:hidden">
            {navItems.map((item) => {
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                    active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <item.icon className="size-3.5" aria-hidden />
                  {item.label}
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="rounded-full bg-copper px-1.5 text-[10px] font-semibold text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </header>

        <main className="flex-1 px-5 py-10 pb-24 sm:px-10 lg:py-14 lg:pb-16">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>

        {/* Mobile Thumb-Friendly Action Dock */}
        {mobilePrimaryAction && (
          <div className="fixed right-0 bottom-0 left-0 z-30 border-t border-border/60 bg-background px-4 py-3 shadow-[0_-10px_30px_rgba(19,38,56,0.08)] lg:hidden">
            {mobilePrimaryAction}
          </div>
        )}

        <div className="hidden lg:block">
          <SiteFooter variant="compact" />
        </div>
      </div>
    </div>
  )
}
