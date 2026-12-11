'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowUpRight, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SignatureX } from '@/components/auth/signature-x'
import { useCampus } from '@/lib/store'
import type { UserRole } from '@/lib/types'

const inputBaseClass =
  'auth-dark-input h-[50px] w-full rounded-[11px] border bg-[#101713] px-4 text-[15px] text-[#F5F5ED] outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-[#A3ACA5]/60 focus:border-[#D5F64A] focus:ring-2 focus:ring-[#D5F64A]/20'

const roleConfig: Record<
  UserRole,
  { label: string; redirect: string; idLabel: string; idHint: string }
> = {
  student: {
    label: 'Student',
    redirect: '/student',
    idLabel: 'Institute ID or email',
    idHint: 'Enter institute ID or email',
  },
  staff: {
    label: 'Staff',
    redirect: '/staff',
    idLabel: 'Staff ID or email',
    idHint: 'Department staff email or ID',
  },
  admin: {
    label: 'Admin',
    redirect: '/admin',
    idLabel: 'Admin ID or email',
    idHint: 'Administrator email or ID',
  },
}

interface FieldErrors {
  identifier?: string
  password?: string
  name?: string
  email?: string
  rollNo?: string
  confirmPassword?: string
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
  const prefersReducedMotion = useReducedMotion()
  const { currentUser, configured, schemaReady, emptyDatabase, seedDatabase, login, registerStudent } = useCampus()

  const [role, setRole] = useState<UserRole>(initialRole)
  const [mode, setMode] = useState<'login' | 'register'>(
    initialMode === 'register' && initialRole === 'student' ? 'register' : 'login',
  )

  // Shared & Login fields
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Registration fields
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [rollNo, setRollNo] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // Submission & validation state
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [seeding, setSeeding] = useState(false)

  // Sync mode if route props change
  useEffect(() => {
    if (initialMode === 'register' && initialRole === 'student') {
      setMode('register')
      setRole('student')
    }
  }, [initialMode, initialRole])

  // Clear stale errors when switching between login and register
  useEffect(() => {
    setError(null)
    setFieldErrors({})
  }, [mode])

  function switchMode(nextMode: 'login' | 'register') {
    setError(null)
    setFieldErrors({})
    setSuccessMsg(null)
    setShowPassword(false)
    setShowConfirmPassword(false)
    if (nextMode === 'register') {
      setRole('student')
    }
    setMode(nextMode)

    // Keep browser URL in sync without full-screen reload
    if (typeof window !== 'undefined') {
      const targetUrl =
        nextMode === 'register'
          ? `/register${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ''}`
          : `/login${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ''}`
      window.history.replaceState(null, '', targetUrl)
    }
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (busy || successMsg) return
    setError(null)
    const nextErrs: FieldErrors = {}
    if (!identifier.trim()) nextErrs.identifier = 'Enter your institute ID or email.'
    if (!password) nextErrs.password = 'Enter your password.'
    if (Object.keys(nextErrs).length > 0) {
      setFieldErrors(nextErrs)
      return
    }
    setFieldErrors({})
    setBusy(true)
    try {
      const res = await login(identifier.trim(), password, role)
      if (!res.ok) {
        setError(res.error ?? 'Invalid credentials. Please check your ID and password.')
        return
      }
      setSuccessMsg('Signed in')
      const target =
        role === 'student' && nextPath && nextPath.startsWith('/student') ? nextPath : roleConfig[role].redirect
      setTimeout(() => {
        router.push(target)
        router.refresh()
      }, 320)
    } catch {
      setError('Network error while signing in. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (busy || successMsg) return
    setError(null)
    const nextErrs: FieldErrors = {}

    if (name.trim().length < 2) nextErrs.name = 'Enter your full name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrs.email = 'Enter a valid institute email address.'
    }
    if (rollNo.trim().length < 3) nextErrs.rollNo = 'Enter your enrollment number.'
    if (password.length < 6) nextErrs.password = 'Password must be at least 6 characters.'
    if (confirmPassword !== password) nextErrs.confirmPassword = 'Passwords do not match.'

    if (Object.keys(nextErrs).length > 0) {
      setFieldErrors(nextErrs)
      return
    }
    setFieldErrors({})
    setBusy(true)
    try {
      const res = await registerStudent({
        name: name.trim(),
        email: email.trim(),
        rollNo: rollNo.trim(),
        program: 'B.Tech',
        password,
      })
      if (!res.ok) {
        setError(res.error ?? 'Registration failed. Please verify your details.')
        return
      }
      setSuccessMsg('Account created')
      const target = nextPath && nextPath.startsWith('/student') ? nextPath : '/student'
      setTimeout(() => {
        router.push(target)
        router.refresh()
      }, 360)
    } catch {
      setError('Network error during registration. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const transitionEase = [0.22, 1, 0.36, 1] as const
  const fieldStagger = (index: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: {
            opacity: 1,
            y: 0,
            transition: { duration: 0.32, delay: 0.05 + index * 0.04, ease: transitionEase },
          },
        }

  return (
    <div className="relative flex min-h-dvh w-full flex-col overflow-x-hidden bg-[#111714] font-[family-name:var(--font-geist-sans)] text-[#F5F5ED]">
      {/* Subtle ambient deep-charcoal radial depth */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 28% 50%, rgba(10, 16, 13, 0.35) 0%, #111714 68%)',
        }}
      />

      {/* Minimal Top Navigation */}
      <header className="relative z-20 mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between px-5 sm:h-20 sm:px-8 lg:px-12">
        <Link
          href="/"
          aria-label="ResolveX Home"
          className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D5F64A]"
        >
          <span className="text-[1.2rem] font-extrabold leading-none tracking-[-0.04em] text-[#F5F5ED] sm:text-[1.35rem] lg:text-[1.5rem]">
            Resolve<span className="text-[#D5F64A]">X</span>
          </span>
        </Link>

        <Link
          href="/"
          className="group inline-flex items-center gap-1.5 text-[13px] font-medium text-[#A3ACA5] transition-colors duration-200 hover:text-[#F5F5ED] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D5F64A] sm:text-sm"
        >
          <span className="relative after:absolute after:-bottom-0.5 after:left-0 after:h-[1px] after:w-0 after:bg-[#D5F64A] after:transition-all after:duration-200 group-hover:after:w-full">
            Back to home
          </span>
          <ArrowUpRight
            className="size-4 text-[#D5F64A] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden
          />
        </Link>
      </header>

      {/* Main Full-Screen Split Content */}
      <main className="relative z-10 mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 items-center gap-6 px-5 pb-10 pt-2 sm:px-8 lg:grid-cols-[1.22fr_1fr] lg:gap-8 lg:px-12 lg:py-6">
        {/* Left (~55%): Signature Metallic X + Animated Lime Line */}
        <section className="flex items-center justify-center py-2 lg:py-0">
          <SignatureX mode={mode} />
        </section>

        {/* Right (~45%): Minimal Integrated Authentication Form */}
        <section className="relative z-10 flex w-full items-center justify-center lg:justify-start lg:pl-4">
          <div className="w-full max-w-[440px]">
            {/* Subtle active session / setup utilities if present */}
            {currentUser && (
              <div className="mb-5 flex items-center justify-between gap-3 rounded-[11px] border border-[#303C32] bg-[#101713] px-3.5 py-2.5 text-xs">
                <span className="truncate text-[#A3ACA5]">
                  Signed in as <strong className="font-semibold text-[#F5F5ED]">{currentUser.name}</strong>
                </span>
                <Link
                  href={`/${currentUser.role}`}
                  className="shrink-0 font-semibold text-[#D5F64A] hover:underline"
                >
                  Open portal →
                </Link>
              </div>
            )}

            {configured && schemaReady && emptyDatabase && (
              <div className="mb-5 rounded-[11px] border border-[#303C32] bg-[#101713] p-3 text-xs">
                <p className="text-[#A3ACA5]">Database tables are empty. Seed official campus accounts to begin.</p>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={async () => {
                    setSeeding(true)
                    setError(null)
                    const res = await seedDatabase()
                    if (!res.ok) setError(res.error ?? 'Failed to initialize campus accounts.')
                    setSeeding(false)
                  }}
                  className="mt-2 inline-flex h-8 w-full items-center justify-center rounded-lg border border-[#303C32] bg-[#19211C] px-3 text-xs font-semibold text-[#D5F64A] hover:border-[#D5F64A]/50 disabled:opacity-60"
                >
                  {seeding ? 'Initializing Campus Accounts…' : 'Initialize Campus Departments & Accounts'}
                </button>
              </div>
            )}

            <AnimatePresence mode="wait" initial={false}>
              {mode === 'login' ? (
                <motion.div
                  key="auth-login"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.28, ease: transitionEase } }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10, transition: { duration: 0.2, ease: transitionEase } }}
                >
                  <h1 className="text-[2.25rem] font-extrabold leading-[1.08] tracking-[-0.035em] text-[#F5F5ED] sm:text-[2.75rem] lg:text-[3rem]">
                    Sign in
                  </h1>

                  {/* Segmented Role Selector with animated lime indicator */}
                  <div
                    role="tablist"
                    aria-label="Select portal role"
                    className="mt-6 grid grid-cols-3 rounded-[11px] border border-[#303C32] bg-[#101713] p-1"
                  >
                    {(['student', 'staff', 'admin'] as UserRole[]).map((r) => {
                      const active = role === r
                      return (
                        <button
                          key={r}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => {
                            setRole(r)
                            setError(null)
                            setFieldErrors({})
                          }}
                          className={cn(
                            'relative z-10 flex h-9 items-center justify-center rounded-[8px] text-[13px] font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A] sm:text-sm',
                            active ? 'text-[#111714]' : 'text-[#A3ACA5] hover:text-[#F5F5ED]',
                          )}
                        >
                          {active && (
                            <motion.span
                              layoutId="auth-role-pill"
                              transition={
                                prefersReducedMotion
                                  ? { duration: 0 }
                                  : { type: 'spring', stiffness: 420, damping: 34 }
                              }
                              className="absolute inset-0 -z-10 rounded-[8px] bg-[#D5F64A]"
                            />
                          )}
                          {roleConfig[r].label}
                        </button>
                      )
                    })}
                  </div>

                  <form onSubmit={handleLoginSubmit} noValidate className="mt-6 flex flex-col gap-5">
                    <motion.div {...fieldStagger(0)} className="flex flex-col gap-2">
                      <label htmlFor="login-id" className="text-[14px] font-medium text-[#F5F5ED]">
                        {roleConfig[role].idLabel}
                      </label>
                      <input
                        id="login-id"
                        name="identifier"
                        autoComplete="username"
                        required
                        value={identifier}
                        onChange={(e) => {
                          setIdentifier(e.target.value)
                          if (fieldErrors.identifier) setFieldErrors((p) => ({ ...p, identifier: undefined }))
                        }}
                        placeholder={roleConfig[role].idHint}
                        aria-invalid={Boolean(fieldErrors.identifier)}
                        className={cn(
                          inputBaseClass,
                          fieldErrors.identifier ? 'border-[#F87171]' : 'border-[#303C32]',
                        )}
                      />
                      {fieldErrors.identifier && (
                        <p className="text-xs text-[#F87171]">{fieldErrors.identifier}</p>
                      )}
                    </motion.div>

                    <motion.div {...fieldStagger(1)} className="flex flex-col gap-2">
                      <label htmlFor="login-pw" className="text-[14px] font-medium text-[#F5F5ED]">
                        Password
                      </label>
                      <div className="relative">
                        <input
                          id="login-pw"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          required
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value)
                            if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }))
                          }}
                          placeholder="Enter password"
                          aria-invalid={Boolean(fieldErrors.password)}
                          className={cn(
                            inputBaseClass,
                            'pr-12',
                            fieldErrors.password ? 'border-[#F87171]' : 'border-[#303C32]',
                          )}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#A3ACA5] transition-colors hover:text-[#F5F5ED] focus-visible:outline-2 focus-visible:outline-[#D5F64A]"
                        >
                          {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                        </button>
                      </div>
                      {fieldErrors.password && (
                        <p className="text-xs text-[#F87171]">{fieldErrors.password}</p>
                      )}
                    </motion.div>

                    {error && (
                      <p
                        role="alert"
                        className="rounded-[10px] border border-[#F87171]/35 bg-[#F87171]/10 px-3.5 py-2.5 text-xs font-medium text-[#F87171]"
                      >
                        {error}
                      </p>
                    )}

                    <motion.div {...fieldStagger(2)}>
                      <button
                        type="submit"
                        disabled={busy || Boolean(successMsg)}
                        className={cn(
                          'inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-[11px] px-5 text-[15px] font-semibold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A] disabled:cursor-not-allowed',
                          successMsg
                            ? 'bg-[#65D98B] text-[#111714]'
                            : 'bg-[#D5F64A] text-[#111714] hover:-translate-y-0.5 hover:brightness-105 hover:shadow-[0_12px_28px_-10px_rgba(213,246,74,0.45)] active:translate-y-0 disabled:opacity-70',
                        )}
                      >
                        {busy ? (
                          <>
                            <Loader2 className="size-4 animate-spin" aria-hidden />
                            Signing in…
                          </>
                        ) : successMsg ? (
                          <>
                            <CheckCircle2 className="size-4" aria-hidden />
                            {successMsg}
                          </>
                        ) : (
                          'Sign in'
                        )}
                      </button>
                    </motion.div>

                    <p className="pt-0.5 text-[13px] text-[#A3ACA5]">
                      New student?{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('register')}
                        className="font-semibold text-[#D5F64A] underline underline-offset-4 transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A]"
                      >
                        Create account
                      </button>
                    </p>
                  </form>
                </motion.div>
              ) : (
                <motion.div
                  key="auth-register"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.28, ease: transitionEase } }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10, transition: { duration: 0.2, ease: transitionEase } }}
                >
                  <h1 className="text-[2.25rem] font-extrabold leading-[1.08] tracking-[-0.035em] text-[#F5F5ED] sm:text-[2.75rem] lg:text-[3rem]">
                    Create account
                  </h1>

                  <form onSubmit={handleRegisterSubmit} noValidate className="mt-6 flex flex-col gap-3.5">
                    <motion.div {...fieldStagger(0)} className="flex flex-col gap-1.5">
                      <label htmlFor="reg-name" className="text-[14px] font-medium text-[#F5F5ED]">
                        Full name
                      </label>
                      <input
                        id="reg-name"
                        name="name"
                        autoComplete="name"
                        required
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value)
                          if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }))
                        }}
                        placeholder="Full name"
                        aria-invalid={Boolean(fieldErrors.name)}
                        className={cn(
                          inputBaseClass,
                          fieldErrors.name ? 'border-[#F87171]' : 'border-[#303C32]',
                        )}
                      />
                      {fieldErrors.name && <p className="text-xs text-[#F87171]">{fieldErrors.name}</p>}
                    </motion.div>

                    <motion.div {...fieldStagger(1)} className="flex flex-col gap-1.5">
                      <label htmlFor="reg-email" className="text-[14px] font-medium text-[#F5F5ED]">
                        Institute email
                      </label>
                      <input
                        id="reg-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value)
                          if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }))
                        }}
                        placeholder="Institute email"
                        aria-invalid={Boolean(fieldErrors.email)}
                        className={cn(
                          inputBaseClass,
                          fieldErrors.email ? 'border-[#F87171]' : 'border-[#303C32]',
                        )}
                      />
                      {fieldErrors.email && <p className="text-xs text-[#F87171]">{fieldErrors.email}</p>}
                    </motion.div>

                    <motion.div {...fieldStagger(2)} className="flex flex-col gap-1.5">
                      <label htmlFor="reg-roll" className="text-[14px] font-medium text-[#F5F5ED]">
                        Enrollment number
                      </label>
                      <input
                        id="reg-roll"
                        name="rollNo"
                        required
                        value={rollNo}
                        onChange={(e) => {
                          setRollNo(e.target.value)
                          if (fieldErrors.rollNo) setFieldErrors((p) => ({ ...p, rollNo: undefined }))
                        }}
                        placeholder="Enrollment number"
                        aria-invalid={Boolean(fieldErrors.rollNo)}
                        className={cn(
                          inputBaseClass,
                          fieldErrors.rollNo ? 'border-[#F87171]' : 'border-[#303C32]',
                        )}
                      />
                      {fieldErrors.rollNo && <p className="text-xs text-[#F87171]">{fieldErrors.rollNo}</p>}
                    </motion.div>

                    <motion.div {...fieldStagger(3)} className="flex flex-col gap-1.5">
                      <label htmlFor="reg-pw" className="text-[14px] font-medium text-[#F5F5ED]">
                        Password
                      </label>
                      <div className="relative">
                        <input
                          id="reg-pw"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value)
                            if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }))
                          }}
                          placeholder="Password"
                          aria-invalid={Boolean(fieldErrors.password)}
                          className={cn(
                            inputBaseClass,
                            'pr-12',
                            fieldErrors.password ? 'border-[#F87171]' : 'border-[#303C32]',
                          )}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#A3ACA5] transition-colors hover:text-[#F5F5ED] focus-visible:outline-2 focus-visible:outline-[#D5F64A]"
                        >
                          {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                        </button>
                      </div>
                      {fieldErrors.password && <p className="text-xs text-[#F87171]">{fieldErrors.password}</p>}
                    </motion.div>

                    <motion.div {...fieldStagger(4)} className="flex flex-col gap-1.5">
                      <label htmlFor="reg-confirm-pw" className="text-[14px] font-medium text-[#F5F5ED]">
                        Confirm password
                      </label>
                      <div className="relative">
                        <input
                          id="reg-confirm-pw"
                          name="confirmPassword"
                          type={showConfirmPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          value={confirmPassword}
                          onChange={(e) => {
                            setConfirmPassword(e.target.value)
                            if (fieldErrors.confirmPassword) {
                              setFieldErrors((p) => ({ ...p, confirmPassword: undefined }))
                            }
                          }}
                          placeholder="Confirm password"
                          aria-invalid={Boolean(fieldErrors.confirmPassword)}
                          className={cn(
                            inputBaseClass,
                            'pr-12',
                            fieldErrors.confirmPassword ? 'border-[#F87171]' : 'border-[#303C32]',
                          )}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((v) => !v)}
                          aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#A3ACA5] transition-colors hover:text-[#F5F5ED] focus-visible:outline-2 focus-visible:outline-[#D5F64A]"
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="size-4" aria-hidden />
                          ) : (
                            <Eye className="size-4" aria-hidden />
                          )}
                        </button>
                      </div>
                      {fieldErrors.confirmPassword && (
                        <p className="text-xs text-[#F87171]">{fieldErrors.confirmPassword}</p>
                      )}
                    </motion.div>

                    {error && (
                      <p
                        role="alert"
                        className="rounded-[10px] border border-[#F87171]/35 bg-[#F87171]/10 px-3.5 py-2.5 text-xs font-medium text-[#F87171]"
                      >
                        {error}
                      </p>
                    )}

                    <motion.div {...fieldStagger(5)} className="pt-1.5">
                      <button
                        type="submit"
                        disabled={busy || Boolean(successMsg)}
                        className={cn(
                          'inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-[11px] px-5 text-[15px] font-semibold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A] disabled:cursor-not-allowed',
                          successMsg
                            ? 'bg-[#65D98B] text-[#111714]'
                            : 'bg-[#D5F64A] text-[#111714] hover:-translate-y-0.5 hover:brightness-105 hover:shadow-[0_12px_28px_-10px_rgba(213,246,74,0.45)] active:translate-y-0 disabled:opacity-70',
                        )}
                      >
                        {busy ? (
                          <>
                            <Loader2 className="size-4 animate-spin" aria-hidden />
                            Creating account…
                          </>
                        ) : successMsg ? (
                          <>
                            <CheckCircle2 className="size-4" aria-hidden />
                            {successMsg}
                          </>
                        ) : (
                          'Create account'
                        )}
                      </button>
                    </motion.div>

                    <p className="pt-0.5 text-[13px] text-[#A3ACA5]">
                      Already registered?{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className="font-semibold text-[#D5F64A] underline underline-offset-4 transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A]"
                      >
                        Sign in
                      </button>
                    </p>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>
      </main>
    </div>
  )
}
