import { getServerSession } from '@/lib/auth-session'
import { createComplaintInSupabase } from '@/lib/supabase/db'

export async function POST(req: Request) {
  try {
    const session = await getServerSession()
    if (!session) {
      return Response.json({ ok: false, error: 'Authentication required.' }, { status: 401 })
    }
    if (session.role !== 'student') {
      return Response.json({ ok: false, error: 'Only authenticated students can submit complaints.' }, { status: 403 })
    }

    const body = await req.json()
    const created = await createComplaintInSupabase({
      ...body,
      studentId: session.userId,
      studentName: session.name,
      studentRollNo: session.rollNo ?? 'STUDENT',
    })
    return Response.json({
      ok: true,
      id: created.id,
      emailNotifications: created.emailNotifications,
    })
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : 'Could not save complaint to Supabase.' },
      { status: 500 },
    )
  }
}
