import { getSupabaseServer } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const sb = getSupabaseServer()
    if (!sb) {
      return Response.json({ configured: false, schemaReady: false, complaints: [] })
    }
    const { data, error } = await sb
      .from('complaints')
      .select('id, title, location, department, priority, status, escalation_tier, owner_name, estimated_resolution_text, created_at')
      .order('created_at', { ascending: false })
      .limit(20)

    if (error) {
      return Response.json({ configured: true, schemaReady: false, complaints: [] })
    }

    return Response.json({
      configured: true,
      schemaReady: true,
      complaints: (data ?? []).map((c) => ({
        id: c.id,
        title: c.title,
        location: c.location,
        department: c.department,
        priority: c.priority,
        status: c.status,
        escalationTier: Number(c.escalation_tier),
        owner: c.owner_name,
        estimatedResolutionText: c.estimated_resolution_text,
      })),
    })
  } catch {
    return Response.json({ configured: false, schemaReady: false, complaints: [] })
  }
}
