import { getServerSession } from '@/lib/auth-session'
import { getSupabaseServer } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await getServerSession()
  if (!session) {
    return Response.json({ ok: false, authenticated: false }, { status: 401 })
  }

  const sb = getSupabaseServer()
  if (!sb) {
    return Response.json({ ok: false, error: 'Supabase service role is not configured.' }, { status: 503 })
  }

  let complaintsQuery = sb
    .from('complaints')
    .select('id, status, verification_status, reopen_count, hours_elapsed', { count: 'exact' })
    .order('created_at', { ascending: false })
    .limit(1)

  if (session.role === 'student') {
    complaintsQuery = complaintsQuery.eq('student_id', session.userId)
  }

  let notificationsQuery = sb
    .from('notifications')
    .select('id, created_at', { count: 'exact' })
    .order('created_at', { ascending: false })
    .limit(1)

  if (session.role === 'student') {
    notificationsQuery = notificationsQuery.eq('recipient_role', 'student')
  }

  const [compRes, notifRes] = await Promise.all([complaintsQuery, notificationsQuery])

  const watermark = [
    compRes.count ?? 0,
    compRes.data?.[0]?.id ?? '',
    compRes.data?.[0]?.status ?? '',
    compRes.data?.[0]?.verification_status ?? '',
    compRes.data?.[0]?.reopen_count ?? 0,
    notifRes.count ?? 0,
    notifRes.data?.[0]?.id ?? '',
  ].join('|')

  return Response.json({
    ok: true,
    watermark,
  })
}
