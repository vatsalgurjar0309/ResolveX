import Link from 'next/link'
import {
  ArrowRight,
  FileEdit,
  GraduationCap,
  Layers,
  Mic,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { Logo } from '@/components/logo'
import { SiteFooter } from '@/components/footer'
import { Campus3DStage } from '@/components/landing/campus-3d-stage'
import { LiveTrackerSection } from '@/components/landing/landing-interactive'
import {
  AccountabilitySystemSection,
  CampusProblemSection,
  HowResolvexWorksSection,
  LiveAiEngineSection,
} from '@/components/landing/narrative-sections'
import { TopScrollProgress } from '@/components/landing/scroll-primitives'

const portalCards = [
  {
    href: '/login?role=student',
    directHref: '/student',
    title: 'Student Login',
    subtitle: 'Report via text, photo, or Hindi/English voice',
    icon: GraduationCap,
  },
  {
    href: '/login?role=staff',
    directHref: '/staff',
    title: 'Staff Login',
    subtitle: 'Smart priority queues across 6 campus departments',
    icon: Users,
  },
  {
    href: '/login?role=admin',
    directHref: '/admin',
    title: 'Admin Login',
    subtitle: '24h / 48h / 72h escalations, analytics & reports',
    icon: ShieldCheck,
  },
]

export default function HomePage() {
  return (
    <div id="top" className="flex min-h-dvh flex-col bg-background text-foreground">
      <TopScrollProgress />

      {/* Collegiate Navy Navigation Bar (Solid Opaque — Zero Glassmorphism) */}
      <header className="sticky top-0 z-40 border-b border-sidebar-border bg-sidebar text-sidebar-foreground shadow-[0_6px_20px_-10px_rgba(19,38,56,0.35)]">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" aria-label="Resolvex CampusResolve AI Home" className="flex items-center gap-3">
            <Logo />
            <span className="flex flex-col leading-none">
              <span className="font-serif text-base font-semibold tracking-wide sm:text-lg">
                RESOLVE<span className="text-[#d4895c]">X</span>
              </span>
              <span className="mt-0.5 text-[10px] tracking-[0.18em] uppercase opacity-65">
                CampusResolve AI · Acropolis
              </span>
            </span>
          </Link>

          <nav aria-label="Case study sections" className="hidden items-center gap-7 text-xs font-medium tracking-wide lg:flex">
            <a href="#top" className="text-white transition-colors">
              Overview
            </a>
            <a href="#problem" className="text-sidebar-foreground/70 transition-colors hover:text-white">
              Campus Problem
            </a>
            <a href="#how-it-works" className="text-sidebar-foreground/70 transition-colors hover:text-white">
              How It Works
            </a>
            <a href="#features" className="text-sidebar-foreground/70 transition-colors hover:text-white">
              Live AI Engine
            </a>
            <a href="#about" className="text-sidebar-foreground/70 transition-colors hover:text-white">
              Accountability
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/register"
              className="hidden rounded-lg border border-sidebar-border px-3.5 py-2 text-xs font-semibold text-sidebar-foreground transition-colors hover:bg-sidebar-accent sm:inline-flex"
            >
              Register
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#b5683a] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#9f572e]"
            >
              Sign In
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* SECTION 1: HERO — RESOLVEX + Subtle 3D Campus Visualization + Parallax */}
        <section className="relative overflow-hidden pt-14 pb-16 sm:pt-20 sm:pb-24">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 lg:grid-cols-12">
            {/* Editorial Typography Column */}
            <div className="relative z-10 flex flex-col gap-6 lg:col-span-6">
              <div className="flex items-center gap-3">
                <span aria-hidden className="h-0.5 w-12 bg-copper" />
                <span className="text-[11px] font-semibold tracking-[0.2em] text-copper uppercase">
                  01 — Resolvex · Acropolis Institute
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <p className="font-mono text-xs font-semibold tracking-[0.28em] text-muted-foreground uppercase">
                  RESOLVEX
                </p>
                <h1 className="font-serif text-5xl font-semibold tracking-tight text-foreground sm:text-6xl lg:text-[4rem] lg:leading-[1.06]">
                  Every Campus Issue.
                  <span className="mt-1 block">
                    Tracked. Owned.{' '}
                    <em className="font-serif text-copper italic">Resolved.</em>
                  </span>
                </h1>
              </div>

              <p className="max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
                An AI-powered campus accountability platform ensuring every student grievance is prioritized, assigned to
                a named owner, escalated on time, and verified solved.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  href="/student?voice=1"
                  className="inline-flex h-12 items-center gap-2.5 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
                >
                  <Mic className="size-4 text-[#f2be9a]" aria-hidden />
                  Talk To Resolvex
                </Link>
                <Link
                  href="/student?new=1"
                  className="inline-flex h-12 items-center gap-2.5 rounded-xl border border-input bg-card px-5 text-sm font-semibold text-foreground shadow-card transition-colors hover:bg-surface"
                >
                  <FileEdit className="size-4 text-copper" aria-hidden />
                  Report an Issue
                </Link>
                <a
                  href="#track"
                  className="inline-flex h-12 items-center gap-2.5 rounded-xl border border-input bg-card px-5 text-sm font-semibold text-foreground shadow-card transition-colors hover:bg-surface"
                >
                  <Layers className="size-4 text-copper" aria-hidden />
                  Track My Complaint
                </a>
              </div>
            </div>

            {/* 3D Mouse-Reactive Campus Visualization Column */}
            <div className="lg:col-span-6">
              <Campus3DStage />
            </div>
          </div>

          {/* Secure Role Portals Bar with Layered Elevation */}
          <div className="mx-auto mt-14 w-full max-w-6xl px-6">
            <div className="grid divide-y overflow-hidden rounded-2xl border border-border bg-card shadow-[0_18px_40px_-18px_rgba(19,38,56,0.14)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {portalCards.map((p) => (
                <div key={p.title} className="group flex items-center justify-between gap-4 p-5 transition-colors hover:bg-surface/60">
                  <Link href={p.href} className="flex min-w-0 flex-1 items-center gap-4">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <p.icon className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-serif text-lg font-semibold text-foreground">{p.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{p.subtitle}</span>
                    </span>
                  </Link>
                  <Link
                    href={p.directHref}
                    title={`Open ${p.title.replace(' Login', '')} Portal`}
                    className="rounded-lg border border-border/70 bg-background px-2.5 py-1 text-xs font-semibold text-copper transition-colors hover:border-copper hover:bg-accent-soft"
                  >
                    Open →
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 2: CAMPUS PROBLEM (Infographic Storytelling) */}
        <CampusProblemSection />

        {/* SECTION 3: HOW RESOLVEX WORKS (7-Step Scroll Spine) */}
        <HowResolvexWorksSection />

        {/* SECTION 4: LIVE AI ENGINE (Interactive Typing Analysis) */}
        <LiveAiEngineSection />

        {/* SECTION 5: CAMPUS ACCOUNTABILITY SYSTEM (Large Process Visualization) */}
        <AccountabilitySystemSection />

        {/* LIVE SUPABASE COMPLAINT TRACKER (Preserved Feature) */}
        <div className="pb-20">
          <LiveTrackerSection />
        </div>
      </main>

      <SiteFooter variant="full" />
    </div>
  )
}
