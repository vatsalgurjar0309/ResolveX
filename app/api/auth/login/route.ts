import { setServerSessionCookie } from '@/lib/auth-session'
import { authenticateSupabaseUser } from '@/lib/supabase/db'
import type { UserRole } from '@/lib/types'

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      identifier?: string
      email?: string
      password?: string
      expectedRole?: UserRole
    }
    const idOrEmail = (body?.identifier ?? body?.email ?? '').trim()
    if (!idOrEmail || !body?.password) {
      return Response.json({ ok: false, error: 'ID/Email and password are required.' }, { status: 400 })
    }
    const res = await authenticateSupabaseUser(idOrEmail, body.password, body.expectedRole)
    if (res.ok) {
      await setServerSessionCookie({
        userId: res.user.id,
        role: res.user.role,
        name: res.user.name,
        email: res.user.email,
        rollNo: res.user.rollNo,
        program: res.user.program,
        department: res.user.department,
        title: res.user.title,
        isPrincipal: res.user.isPrincipal,
      })
    }
    return Response.json(res, { status: res.ok ? 200 : 401 })
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : 'Authentication error.' },
      { status: 500 },
    )
  }
}
