import { getServerSession } from '@/lib/auth-session'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await getServerSession()
  if (!session) {
    return Response.json({ authenticated: false, user: null })
  }
  return Response.json({
    authenticated: true,
    user: {
      id: session.userId,
      role: session.role,
      name: session.name,
      email: session.email,
      rollNo: session.rollNo,
      program: session.program,
      department: session.department,
      title: session.title,
      isPrincipal: session.isPrincipal,
    },
  })
}
