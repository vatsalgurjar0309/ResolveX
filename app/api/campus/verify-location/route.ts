import { getServerSession } from '@/lib/auth-session'
import { validateCampusLocationSample } from '@/lib/server/geofence'

export async function POST(req: Request) {
  const session = await getServerSession()
  if (!session) {
    return Response.json({ ok: false, code: 'UNAUTHORIZED', error: 'Authentication required.' }, { status: 401 })
  }
  if (session.role !== 'student') {
    return Response.json(
      { ok: false, code: 'FORBIDDEN', error: 'Only authenticated students can verify campus location.' },
      { status: 403 },
    )
  }

  const body = (await req.json().catch(() => null)) as { locationCheck?: unknown } | null
  const result = validateCampusLocationSample(body?.locationCheck)

  if (!result.ok) {
    return Response.json(
      { ok: false, code: result.code, error: result.error },
      { status: result.status },
    )
  }

  return Response.json({
    ok: true,
    onCampus: true,
  })
}
