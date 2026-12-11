import { z } from 'zod'
import { getServerSession } from '@/lib/auth-session'
import { validateCampusLocationSample } from '@/lib/server/geofence'
import { getSupabaseServer } from '@/lib/supabase/server'
import { runCampusActionInSupabase } from '@/lib/supabase/db'

const reopenPayloadSchema = z.object({
  complaintId: z.string().trim().min(1, 'Complaint ID is required.'),
  reason: z
    .string()
    .trim()
    .min(3, 'Please describe what remains unresolved (at least 3 characters).')
    .max(1000),
  locationCheck: z.any().optional(),
})

const studentOnlyActions = new Set(['reply_info', 'confirm_resolved', 'reopen_complaint', 'submit_feedback'])
const staffOrAdminActions = new Set(['accept_complaint', 'update_status', 'request_info'])
const adminOnlyActions = new Set([
  'reassign_complaint',
  'escalate_complaint',
  'run_escalation_sweep',
  'add_department',
  'toggle_department',
  'add_staff',
  'toggle_staff',
  'add_category',
  'toggle_category',
])

export async function POST(req: Request) {
  try {
    const session = await getServerSession()
    if (!session) {
      return Response.json({ ok: false, error: 'Authentication required.' }, { status: 401 })
    }

    const body = (await req.json()) as { action?: string; payload?: Record<string, unknown> }
    if (!body?.action) {
      return Response.json({ ok: false, error: 'Missing action' }, { status: 400 })
    }

    const action = body.action
    const payload = { ...(body.payload ?? {}) }

    if (studentOnlyActions.has(action)) {
      if (session.role !== 'student') {
        return Response.json(
          { ok: false, code: 'FORBIDDEN', error: 'Student role required for this action.' },
          { status: 403 },
        )
      }

      if (action === 'reopen_complaint') {
        const parsedReopen = reopenPayloadSchema.safeParse(payload)
        if (!parsedReopen.success) {
          return Response.json(
            {
              ok: false,
              code: 'INVALID_REQUEST',
              error: parsedReopen.error.issues[0]?.message || 'Invalid reopen complaint request.',
            },
            { status: 400 },
          )
        }

        const locationResult = validateCampusLocationSample(parsedReopen.data.locationCheck)
        if (!locationResult.ok) {
          return Response.json(
            { ok: false, code: locationResult.code, error: locationResult.error },
            { status: locationResult.status },
          )
        }

        delete payload.locationCheck
        payload.complaintId = parsedReopen.data.complaintId
        payload.reason = parsedReopen.data.reason
      } else {
        const complaintId = String(payload.complaintId || '')
        const sb = getSupabaseServer()
        if (sb && complaintId) {
          const { data: comp } = await sb.from('complaints').select('student_id').eq('id', complaintId).maybeSingle()
          if (comp && comp.student_id !== session.userId) {
            return Response.json(
              { ok: false, code: 'FORBIDDEN', error: 'You can only update your own complaints.' },
              { status: 403 },
            )
          }
        }
      }
      payload.studentId = session.userId
      payload.studentName = session.name
    } else if (staffOrAdminActions.has(action)) {
      if (session.role !== 'staff' && session.role !== 'admin') {
        return Response.json({ ok: false, error: 'Staff or Admin role required.' }, { status: 403 })
      }
      payload.staffName = session.name
    } else if (adminOnlyActions.has(action)) {
      if (session.role !== 'admin') {
        return Response.json({ ok: false, error: 'Admin / Principal role required.' }, { status: 403 })
      }
    } else if (action === 'add_remark') {
      payload.author = session.name
      payload.role = session.role
    } else if (action === 'mark_all_notifications_read') {
      payload.role = session.role
    }

    const result = await runCampusActionInSupabase(action, payload)
    return Response.json(result)
  } catch (err) {
    const status =
      typeof (err as { status?: unknown })?.status === 'number' ? (err as { status: number }).status : 500
    const code =
      typeof (err as { code?: unknown })?.code === 'string' ? (err as { code: string }).code : 'INTERNAL_ERROR'
    return Response.json(
      { ok: false, code, error: err instanceof Error ? err.message : 'Database action failed.' },
      { status },
    )
  }
}
