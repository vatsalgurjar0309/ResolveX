import { getServerSession } from '@/lib/auth-session'
import { recommendStaffWork } from '@/lib/ai/gemini-service'
import { fetchCampusBootstrap } from '@/lib/supabase/db'

export const maxDuration = 30

export async function POST() {
  try {
    const session = await getServerSession()
    if (!session || (session.role !== 'staff' && session.role !== 'admin')) {
      return Response.json({ error: 'Staff or Admin authentication required.' }, { status: 403 })
    }

    const data = await fetchCampusBootstrap()
    if (!data.configured || !data.schemaReady) {
      return Response.json({ error: 'Database not ready' }, { status: 503 })
    }
    const openTickets = data.complaints.filter((c) => c.status !== 'resolved')
    const recommendation = await recommendStaffWork(openTickets)
    return Response.json(recommendation)
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Could not compute staff recommendation.' },
      { status: 500 },
    )
  }
}
