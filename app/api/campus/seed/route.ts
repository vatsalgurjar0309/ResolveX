import { getServerSession } from '@/lib/auth-session'
import { fetchCampusBootstrap, seedSupabaseDatabase } from '@/lib/supabase/db'

export async function POST() {
  try {
    const [session, current] = await Promise.all([getServerSession(), fetchCampusBootstrap()])
    if (!current.emptyDatabase && session?.role !== 'admin') {
      return Response.json(
        { ok: false, error: 'Database is already initialized. Admin privileges required to re-seed.' },
        { status: 403 },
      )
    }
    await seedSupabaseDatabase()
    return Response.json({ ok: true })
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to seed Supabase database.' },
      { status: 500 },
    )
  }
}
