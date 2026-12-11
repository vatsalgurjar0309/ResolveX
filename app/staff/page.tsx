import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getServerSession } from '@/lib/auth-session'
import { RoleAccessDenied } from '@/components/auth/role-guard'
import { StaffQueue } from '@/components/staff/staff-queue'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Staff Command Center · CampusResolve AI',
}

export default async function StaffPage({
  searchParams,
}: {
  searchParams?: Promise<{ ticket?: string }>
}) {
  const session = await getServerSession()
  if (!session) {
    redirect('/login?role=staff')
  }
  if (session.role !== 'staff') {
    return <RoleAccessDenied requiredRole="staff" currentRole={session.role} currentName={session.name} />
  }

  const params = searchParams ? await searchParams : {}
  const initialTicketId = typeof params.ticket === 'string' && params.ticket.trim() ? params.ticket.trim() : undefined

  return <StaffQueue initialTicketId={initialTicketId} />
}
