import Link from 'next/link'
import { BrandWordmark } from '@/components/logo'

export function SiteFooter({ variant = 'compact' }: { variant?: 'full' | 'compact' }) {
  if (variant === 'compact') {
    return (
      <footer className="mt-auto border-t border-border/50 bg-background/60 px-6 py-6 sm:px-10">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-4 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-serif text-sm font-semibold text-foreground">
              CampusResolve <span className="text-copper">AI</span>
            </span>
            <span aria-hidden>·</span>
            <span>Acropolis Institute of Technology</span>
            <span aria-hidden className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">24h / 48h / 72h SLA Accountability</span>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5">
            <Link href="/" className="transition-colors hover:text-foreground">
              Home
            </Link>
            <Link href="/student" className="transition-colors hover:text-foreground">
              Student
            </Link>
            <Link href="/staff" className="transition-colors hover:text-foreground">
              Staff
            </Link>
            <Link href="/admin" className="transition-colors hover:text-foreground">
              Admin
            </Link>
            <Link href="/login" className="transition-colors hover:text-foreground">
              Sign In
            </Link>
          </nav>
        </div>
      </footer>
    )
  }

  return (
    <footer className="bg-sidebar text-sidebar-foreground">
      <div className="mx-auto w-full max-w-6xl px-6 py-14">
        <div className="grid gap-10 border-b border-sidebar-border/80 pb-12 sm:grid-cols-2 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-5">
            <Link href="/" className="w-fit" aria-label="CampusResolve AI Home">
              <BrandWordmark subtext />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-sidebar-foreground/75">
              An AI-Powered Campus Accountability System ensuring every student complaint is prioritized, assigned,
              tracked, resolved, and verified without getting lost in the process.
            </p>
            <p className="font-mono text-xs text-[#d4895c]">
              Acropolis Institute of Technology · Campus Operations
            </p>
          </div>

          <div className="flex flex-col gap-3 lg:col-span-2">
            <p className="text-xs font-semibold tracking-wider text-white uppercase">Portals</p>
            <ul className="flex flex-col gap-2.5 text-sm text-sidebar-foreground/75">
              <li>
                <Link href="/student" className="transition-colors hover:text-white">
                  Student Portal
                </Link>
              </li>
              <li>
                <Link href="/staff" className="transition-colors hover:text-white">
                  Staff Command Center
                </Link>
              </li>
              <li>
                <Link href="/admin" className="transition-colors hover:text-white">
                  Admin &amp; Principal
                </Link>
              </li>
              <li>
                <Link href="/register" className="transition-colors hover:text-white">
                  Student Registration
                </Link>
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-3 lg:col-span-2">
            <p className="text-xs font-semibold tracking-wider text-white uppercase">Platform</p>
            <ul className="flex flex-col gap-2.5 text-sm text-sidebar-foreground/75">
              <li>
                <a href="#track" className="transition-colors hover:text-white">
                  Track Complaint
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="transition-colors hover:text-white">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#features" className="transition-colors hover:text-white">
                  AI Capabilities
                </a>
              </li>
              <li>
                <a href="#about" className="transition-colors hover:text-white">
                  Escalation Policy
                </a>
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-3 lg:col-span-3">
            <p className="text-xs font-semibold tracking-wider text-white uppercase">Escalation Matrix</p>
            <ul className="flex flex-col gap-2 text-xs text-sidebar-foreground/75">
              <li className="flex items-center justify-between border-b border-sidebar-border/60 pb-1.5">
                <span>24 Hours Unresolved</span>
                <span className="font-semibold text-[#f2be9a]">Department Head</span>
              </li>
              <li className="flex items-center justify-between border-b border-sidebar-border/60 pb-1.5">
                <span>48 Hours Unresolved</span>
                <span className="font-semibold text-[#f2be9a]">Admin Officer</span>
              </li>
              <li className="flex items-center justify-between pb-1">
                <span>72 Hours Unresolved</span>
                <span className="font-semibold text-[#f2be9a]">Principal Office</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-3 pt-6 text-xs text-sidebar-foreground/60 sm:flex-row sm:items-center">
          <p>© 2026 CampusResolve AI · Acropolis Institute of Technology. All rights reserved.</p>
          <p>6 Connected Departments · Hindi &amp; English Voice Triage · Verified Resolution Closure</p>
        </div>
      </div>
    </footer>
  )
}
