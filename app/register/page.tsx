import type { Metadata } from 'next'
import { AuthPortal } from '@/components/auth/auth-portal'

export const metadata: Metadata = {
  title: 'Student Registration · CampusResolve AI',
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const sp = await searchParams
  return <AuthPortal initialRole="student" initialMode="register" nextPath={sp.next} />
}
