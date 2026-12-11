import type { Metadata } from 'next'
import { AuthPortal } from '@/components/auth/auth-portal'
import type { UserRole } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Sign In · CampusResolve AI',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; mode?: string; next?: string }>
}) {
  const sp = await searchParams
  const role: UserRole = sp.role === 'staff' || sp.role === 'admin' ? sp.role : 'student'
  const mode = sp.mode === 'register' ? 'register' : 'login'
  const safeNext = sp.next && sp.next.startsWith('/') && !sp.next.startsWith('//') ? sp.next : undefined
  return <AuthPortal initialRole={role} initialMode={mode} nextPath={safeNext} />
}
