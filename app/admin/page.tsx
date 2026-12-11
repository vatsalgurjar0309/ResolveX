import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getServerSession } from '@/lib/auth-session'
import { RoleAccessDenied } from '@/components/auth/role-guard'
import { AdminOverview } from '@/components/admin/admin-overview'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Admin & Principal Console · CampusResolve AI',
}

export default async function AdminPage() {
  const session = await getServerSession()
  if (!session) {
    redirect('/login?role=admin')
  }
  if (session.role !== 'admin') {
    return <RoleAccessDenied requiredRole="admin" currentRole={session.role} currentName={session.name} />
  }

  return <AdminOverview />
}
