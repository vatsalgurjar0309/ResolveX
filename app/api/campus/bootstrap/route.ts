import { getServerSession } from '@/lib/auth-session'
import { fetchCampusBootstrap } from '@/lib/supabase/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const [session, data] = await Promise.all([getServerSession(), fetchCampusBootstrap()])

    if (!session) {
      return Response.json({
        configured: data.configured,
        missingEnv: data.missingEnv,
        schemaReady: data.schemaReady,
        schemaError: data.schemaError,
        emptyDatabase: data.emptyDatabase,
        authenticated: false,
        currentUser: null,
        users: [],
        departments: [],
        staff: [],
        categories: [],
        complaints: [],
        notifications: [],
        escalations: [],
      })
    }

    const matchedUser =
      data.users.find((u) => u.id === session.userId) ??
      data.users.find((u) => u.email.toLowerCase() === session.email.toLowerCase())

    if (data.users.length > 0 && !matchedUser) {
      return Response.json({
        configured: data.configured,
        missingEnv: data.missingEnv,
        schemaReady: data.schemaReady,
        schemaError: data.schemaError,
        emptyDatabase: data.emptyDatabase,
        authenticated: false,
        currentUser: null,
        users: [],
        departments: [],
        staff: [],
        categories: [],
        complaints: [],
        notifications: [],
        escalations: [],
      })
    }

    const currentUser =
      matchedUser ?? {
        id: session.userId,
        name: session.name,
        email: session.email,
        role: session.role,
        rollNo: session.rollNo,
        program: session.program,
        department: session.department,
        title: session.title,
        isPrincipal: session.isPrincipal,
      }

    if (session.role === 'student') {
      return Response.json({
        ...data,
        authenticated: true,
        currentUser,
        users: [currentUser],
        staff: [],
        escalations: [],
        complaints: data.complaints.filter((c) => c.studentId === currentUser.id),
        notifications: data.notifications.filter(
          (n) => n.recipientRole === 'student' && (!n.recipientId || n.recipientId === currentUser.id),
        ),
      })
    }

    if (session.role === 'staff') {
      return Response.json({
        ...data,
        authenticated: true,
        currentUser,
        users: [currentUser],
        complaints: data.complaints,
        notifications: data.notifications.filter((n) => n.recipientRole === 'staff' || n.recipientRole === 'all'),
      })
    }

    return Response.json({
      ...data,
      authenticated: true,
      currentUser,
    })
  } catch (err) {
    return Response.json(
      {
        configured: false,
        missingEnv: [],
        schemaReady: false,
        schemaError: err instanceof Error ? err.message : 'Failed to connect to Supabase.',
        emptyDatabase: true,
        authenticated: false,
        currentUser: null,
        users: [],
        departments: [],
        staff: [],
        categories: [],
        complaints: [],
        notifications: [],
        escalations: [],
      },
      { status: 500 },
    )
  }
}
