import { getServerSession } from '@/lib/auth-session'
import { departmentList } from '@/lib/resolver'
import { getSupabaseServer } from '@/lib/supabase/server'
import type { DepartmentName } from '@/lib/types'

export const dynamic = 'force-dynamic'

export interface EligibleStaffOption {
  id: string
  name: string
  roleLabel: string
  department: DepartmentName
}

export async function GET(req: Request) {
  const session = await getServerSession()
  if (!session) {
    return Response.json({ ok: false, code: 'UNAUTHORIZED', error: 'Authentication required.' }, { status: 401 })
  }
  if (session.role !== 'student') {
    return Response.json(
      { ok: false, code: 'FORBIDDEN', error: 'Only authenticated students can view eligible staff options.' },
      { status: 403 },
    )
  }

  const { searchParams } = new URL(req.url)
  const rawDept = (searchParams.get('department') ?? '').trim()
  if (!departmentList.includes(rawDept as DepartmentName)) {
    return Response.json(
      { ok: false, code: 'INVALID_DEPARTMENT', error: 'Valid campus department is required.' },
      { status: 400 },
    )
  }

  const department = rawDept as DepartmentName
  const sb = getSupabaseServer()
  if (!sb) {
    return Response.json(
      { ok: false, code: 'SERVICE_UNAVAILABLE', error: 'Database is not configured.' },
      { status: 503 },
    )
  }

  const { data: rows, error } = await sb
    .from('staff')
    .select('id, name, department, designation')
    .eq('department', department)
    .eq('active', true)
    .order('name', { ascending: true })

  if (error) {
    return Response.json(
      { ok: false, code: 'INTERNAL_ERROR', error: 'Could not load eligible staff right now.' },
      { status: 500 },
    )
  }

  const staff: EligibleStaffOption[] = (rows ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    roleLabel: String(row.designation || `${department} Staff`),
    department,
  }))

  return Response.json({
    ok: true,
    department,
    staff,
    proposedAutoAssignee: staff[0] ?? null,
  })
}
