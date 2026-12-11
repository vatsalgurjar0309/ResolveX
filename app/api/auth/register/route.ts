import { setServerSessionCookie } from '@/lib/auth-session'
import { registerSupabaseStudent } from '@/lib/supabase/db'

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      name?: string
      email?: string
      rollNo?: string
      program?: string
      password?: string
    }
    if (!body?.name || !body?.email || !body?.rollNo || !body?.password) {
      return Response.json({ ok: false, error: 'All registration fields are required.' }, { status: 400 })
    }
    const res = await registerSupabaseStudent({
      name: body.name,
      email: body.email,
      rollNo: body.rollNo,
      program: body.program || 'B.Tech',
      password: body.password,
    })
    if (res.ok) {
      await setServerSessionCookie({
        userId: res.user.id,
        role: 'student',
        name: res.user.name,
        email: res.user.email,
        rollNo: res.user.rollNo,
        program: res.user.program,
      })
    }
    return Response.json(res, { status: res.ok ? 200 : 400 })
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : 'Registration error.' },
      { status: 500 },
    )
  }
}
