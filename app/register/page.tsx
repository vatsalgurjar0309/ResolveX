import type { Metadata } from 'next'
import { AuthPortal } from '@/components/auth/auth-portal'

export const metadata: Metadata = {
  title: 'Student Registration · CampusResolve AI',
}

export default function RegisterPage() {
  return <AuthPortal initialRole="student" initialMode="register" />
}
