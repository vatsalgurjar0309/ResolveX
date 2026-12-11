import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getServerSession } from '@/lib/auth-session'
import { RoleAccessDenied } from '@/components/auth/role-guard'
import { StudentDashboard } from '@/components/student/student-dashboard'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Student Portal · CampusResolve AI',
}

export default async function StudentPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string; voice?: string; ticket?: string }>
}) {
  const sp = await searchParams
  const session = await getServerSession()
  if (!session) {
    const nextUrl = sp.voice === '1' ? '/student?voice=1' : sp.new === '1' ? '/student?new=1' : '/student'
    redirect(`/login?role=student&next=${encodeURIComponent(nextUrl)}`)
  }
  if (session.role !== 'student') {
    return <RoleAccessDenied requiredRole="student" currentRole={session.role} currentName={session.name} />
  }

  return (
    <StudentDashboard
      initialOpenNew={sp.new === '1'}
      initialOpenVoice={sp.voice === '1'}
      initialTicketId={sp.ticket}
    />
  )
}
