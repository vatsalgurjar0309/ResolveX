import { clearServerSessionCookie } from '@/lib/auth-session'

export async function POST() {
  await clearServerSessionCookie()
  return Response.json({ ok: true })
}
