import { getServerSession } from '@/lib/auth-session'
import { getSupabaseServer } from '@/lib/supabase/server'
import { runCampusActionInSupabase } from '@/lib/supabase/db'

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
        return Response.json({ ok: false, error: 'Student role required for this action.' }, { status: 403 })
      }
      const complaintId = String(payload.complaintId || '')
      const sb = getSupabaseServer()
      if (sb && complaintId) {
        const { data: comp } = await sb.from('complaints').select('student_id').eq('id', complaintId).maybeSingle()
        if (comp && comp.student_id !== session.userId) {
          return Response.json({ ok: false, error: 'You can only update your own complaints.' }, { status: 403 })
        }
      }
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
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : 'Database action failed.' },
      { status: 500 },
    )
  }
}
