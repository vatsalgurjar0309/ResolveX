import Link from 'next/link'
import { ArrowLeft, Lock, ShieldAlert } from 'lucide-react'
import { BrandWordmark } from '@/components/logo'
import { SiteFooter } from '@/components/footer'
import type { UserRole } from '@/lib/types'

const roleLabels: Record<UserRole, string> = {
  student: 'Student Portal',
  staff: 'Staff Command Center',
  admin: 'Admin / Principal Console',
}

export function RoleAccessDenied({
  requiredRole,
  currentRole,
  currentName,
}: {
  requiredRole: UserRole
  currentRole: UserRole
  currentName: string
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/">
            <BrandWordmark subtext />
          </Link>
          <Link href={`/${currentRole}`} className="inline-flex items-center gap-1.5 text-xs font-medium text-sidebar-foreground/80 hover:text-white">
            <ArrowLeft className="size-3.5" aria-hidden />
            Back to {roleLabels[currentRole]}
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 items-center px-6 py-16">
        <div className="w-full rounded-2xl border border-border/60 bg-card p-8 shadow-editorial sm:p-10">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-danger uppercase">
            <ShieldAlert className="size-4" aria-hidden />
            Access Restricted
          </div>
          <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight">
            {roleLabels[requiredRole]} Requires {requiredRole.toUpperCase()} Credentials
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            You are currently signed in as <strong className="text-foreground">{currentName}</strong> (
            <span className="capitalize">{currentRole}</span>). For campus accountability and privacy, each role can only
            access its dedicated portal.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href={`/${currentRole}`}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Go to {roleLabels[currentRole]}
            </Link>
            <Link
              href={`/login?role=${requiredRole}`}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-background px-5 text-xs font-semibold hover:bg-surface"
            >
              <Lock className="size-3.5 text-copper" aria-hidden />
              Sign In as {requiredRole.toUpperCase()}
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter variant="compact" />
    </div>
  )
}
