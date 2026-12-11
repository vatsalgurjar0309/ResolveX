'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  GraduationCap,
  KeyRound,
  Lock,
  ShieldCheck,
  UserPlus,
  Wrench,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { BrandWordmark } from '@/components/logo'
import { SiteFooter } from '@/components/footer'
import { useCampus } from '@/lib/store'
import type { UserRole } from '@/lib/types'

const inputClass =
  'h-10 w-full rounded-lg border border-input bg-card px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-3 focus:ring-primary/15'

const roleConfig: Record<
  UserRole,
  { label: string; icon: typeof GraduationCap; subtitle: string; redirect: string; idHint: string }
> = {
  student: {
    label: 'Student Login',
    icon: GraduationCap,
    subtitle: 'Report issues via text, photo, or Hindi/English voice and track live resolution.',
    redirect: '/student',
    idHint: 'e.g. 0827CS231018 or aanya@acropolis.in',
  },
  staff: {
    label: 'Staff Login',
    icon: Wrench,
    subtitle: 'Manage department priority queues across Electrical, Plumbing, IT, Hostel, Admin & Security.',
    redirect: '/staff',
    idHint: 'e.g. staff-elec-1 or suresh.electrical@acropolis.in',
  },
  admin: {
    label: 'Admin / Principal',
    icon: ShieldCheck,
    subtitle: 'Monitor campus SLAs, 24h/48h/72h escalations, analytics, and operational reports.',
    redirect: '/admin',
    idHint: 'e.g. admin-ao or kavita.ao@acropolis.in',
  },
}

const credentialReference: Record<UserRole, { id: string; email: string; roleNote: string; pwHint: string }[]> = {
  student: [
    { id: '0827CS231018', email: 'aanya@acropolis.in', roleNote: 'Aanya Mehta · B.Tech CSE', pwHint: 'student123' },
    { id: '0827EC231044', email: 'dev@acropolis.in', roleNote: 'Dev Patel · B.Tech ECE', pwHint: 'student123' },
  ],
  staff: [
    { id: 'staff-elec-1', email: 'suresh.electrical@acropolis.in', roleNote: 'Suresh Kumar · Electrical', pwHint: 'staff123' },
    { id: 'staff-plumb-1', email: 'ramesh.plumbing@acropolis.in', roleNote: 'Ramesh Yadav · Plumbing', pwHint: 'staff123' },
    { id: 'staff-it-1', email: 'rahul.it@acropolis.in', roleNote: 'Rahul Verma · IT', pwHint: 'staff123' },
    { id: 'staff-hostel-1', email: 'lakshmi.hostel@acropolis.in', roleNote: 'Lakshmi Menon · Hostel', pwHint: 'staff123' },
    { id: 'staff-admin-1', email: 'anil.admin@acropolis.in', roleNote: 'Dr. Anil Gupta · Admin', pwHint: 'staff123' },
    { id: 'staff-sec-1', email: 'vikram.security@acropolis.in', roleNote: 'Vikram Singh · Security', pwHint: 'staff123' },
  ],
  admin: [
    { id: 'admin-ao', email: 'kavita.ao@acropolis.in', roleNote: 'Dr. Kavita Rao · Admin Officer', pwHint: 'admin123' },
    { id: 'admin-principal', email: 'principal@acropolis.in', roleNote: 'Prof. S. K. Sharma · Principal', pwHint: 'principal123' },
  ],
}

export function AuthPortal({
  initialRole = 'student',
  initialMode = 'login',
  nextPath,
}: {
  initialRole?: UserRole
  initialMode?: 'login' | 'register'
  nextPath?: string
}) {
  const router = useRouter()
  const { currentUser, configured, schemaReady, emptyDatabase, seedDatabase, login, registerStudent } = useCampus()
  const [role, setRole] = useState<UserRole>(initialRole)
  const [mode, setMode] = useState<'login' | 'register'>(initialMode === 'register' && initialRole === 'student' ? 'register' : 'login')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [seeding, setSeeding] = useState(false)

  // Registration fields
  const [name, setName] = useState('')
  const [rollNo, setRollNo] = useState('')
  const [program, setProgram] = useState('B.Tech CSE · Year 3')

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const res = await login(identifier, password, role)
      if (!res.ok) {
        setError(res.error ?? 'Authentication failed.')
        return
      }
      const target =
        role === 'student' && nextPath && nextPath.startsWith('/student') ? nextPath : roleConfig[role].redirect
      router.push(target)
      router.refresh()
    } finally {
      setBusy(false)
    }
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    setBusy(true)
    try {
      const res = await registerStudent({ name, email: identifier, rollNo, program, password })
      if (!res.ok) {
        setError(res.error ?? 'Registration failed.')
        return
      }
      const target = nextPath && nextPath.startsWith('/student') ? nextPath : '/student'
      router.push(target)
      router.refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/">
            <BrandWordmark subtext />
          </Link>
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-sidebar-foreground/80 hover:text-white">
            <ArrowLeft className="size-4" aria-hidden />
            Back to Campus Home
          </Link>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-10 px-6 py-12 lg:grid-cols-12">
        {/* Left editorial summary + credential reference */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          <div className="h-0.5 w-12 bg-copper" />
          <h1 className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
            ID &amp; Password Access
            <span className="block text-copper italic">Acropolis Institute</span>
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">{roleConfig[role].subtitle}</p>

          {currentUser && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-copper/30 bg-accent-soft/45 px-4 py-3 text-xs">
              <div>
                <p className="font-semibold text-foreground">
                  Active session: {currentUser.name} ({currentUser.role.toUpperCase()})
                </p>
                <p className="text-muted-foreground">Signing in below will switch your verified session.</p>
              </div>
              <Link
                href={`/${currentUser.role}`}
                className="shrink-0 rounded-lg bg-primary px-3 py-1.5 font-semibold text-primary-foreground"
              >
                Open Portal
              </Link>
            </div>
          )}

          <div className="rounded-xl border bg-card p-5 shadow-card">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-copper uppercase">
              <KeyRound className="size-3.5" aria-hidden />
              Registered {role.toUpperCase()} IDs
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {!configured || !schemaReady
                ? 'Connect Supabase and run supabase/schema.sql first.'
                : emptyDatabase
                  ? 'Your Supabase tables are empty. Initialize demo accounts or register a new student.'
                  : 'Click a row to prefill its ID, then enter the password and sign in.'}
            </p>
            {configured && schemaReady && emptyDatabase && (
              <button
                type="button"
                disabled={seeding}
                onClick={async () => {
                  setSeeding(true)
                  setError(null)
                  const res = await seedDatabase()
                  if (!res.ok) setError(res.error ?? 'Failed to initialize database records.')
                  setSeeding(false)
                }}
                className="mt-3 inline-flex h-9 w-full items-center justify-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                {seeding ? 'Initializing Campus Accounts…' : 'Initialize Campus Accounts & Records'}
              </button>
            )}
            <div className="mt-3 flex max-h-64 flex-col gap-2 overflow-y-auto pr-1">
              {credentialReference[role].map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    setMode('login')
                    setIdentifier(acc.id)
                    setError(null)
                  }}
                  className="flex items-center justify-between gap-3 rounded-lg border bg-background px-3.5 py-2.5 text-left transition-colors hover:border-copper/60 hover:bg-surface"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">
                      {acc.roleNote}
                    </p>
                    <p className="truncate font-mono text-[11px] text-muted-foreground">
                      ID: {acc.id} · Pass: {acc.pwHint}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-copper">Use ID</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right authentication card */}
        <div className="rounded-2xl border bg-card p-6 shadow-editorial sm:p-8 lg:col-span-7">
          {/* Role selector */}
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface p-1">
            {(['student', 'staff', 'admin'] as UserRole[]).map((r) => {
              const Icon = roleConfig[r].icon
              const active = role === r
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRole(r)
                    setError(null)
                    if (r !== 'student') setMode('login')
                  }}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold transition-all sm:text-sm',
                    active ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  <span className="capitalize">{r}</span>
                </button>
              )
            })}
          </div>

          {role === 'student' && (
            <div className="mt-5 flex border-b text-sm">
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setError(null)
                }}
                className={cn(
                  'border-b-2 px-4 py-2.5 font-medium transition-colors',
                  mode === 'login' ? 'border-copper text-foreground' : 'border-transparent text-muted-foreground',
                )}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register')
                  setError(null)
                }}
                className={cn(
                  'inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 font-medium transition-colors',
                  mode === 'register' ? 'border-copper text-foreground' : 'border-transparent text-muted-foreground',
                )}
              >
                <UserPlus className="size-3.5" aria-hidden />
                Student Registration
              </button>
            </div>
          )}

          {mode === 'register' && role === 'student' ? (
            <form onSubmit={handleRegisterSubmit} className="mt-6 flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="reg-name" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rohan Sharma"
                    className={inputClass}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="reg-roll" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Student Roll / ID
                  </label>
                  <input
                    id="reg-roll"
                    required
                    value={rollNo}
                    onChange={(e) => setRollNo(e.target.value)}
                    placeholder="e.g. 0827CS241055"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="reg-email" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Institute Email
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="rohan@acropolis.in"
                    className={inputClass}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="reg-program" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Department &amp; Year
                  </label>
                  <input
                    id="reg-program"
                    required
                    value={program}
                    onChange={(e) => setProgram(e.target.value)}
                    placeholder="B.Tech CSE · Year 3"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="reg-pw" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Password (Minimum 6 Characters)
                </label>
                <input
                  id="reg-pw"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create password"
                  className={inputClass}
                />
              </div>

              {error && (
                <p role="alert" className="rounded-lg bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="mt-1 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
              >
                Create Student Account &amp; Sign In
                <ArrowRight className="size-4" aria-hidden />
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="mt-6 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="login-id" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {role === 'student' ? 'Student Roll No / ID or Email' : role === 'staff' ? 'Staff ID or Email' : 'Admin ID or Email'}
                </label>
                <input
                  id="login-id"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={roleConfig[role].idHint}
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="login-pw" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Password
                </label>
                <input
                  id="login-pw"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className={inputClass}
                />
              </div>

              {error && (
                <p role="alert" className="rounded-lg bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="mt-1 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
              >
                <Lock className="size-4" aria-hidden />
                {busy ? 'Verifying Credentials…' : `Sign In to ${roleConfig[role].label}`}
              </button>

              <p className="text-center text-xs text-muted-foreground">
                Protected by signed HTTP-only session cookies and strict role verification.
              </p>
            </form>
          )}
        </div>
      </main>
      <SiteFooter variant="compact" />
    </div>
  )
}
