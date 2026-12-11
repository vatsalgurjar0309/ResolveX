import { z } from 'zod'
import { getServerSession } from '@/lib/auth-session'
import { validateCampusLocationSample } from '@/lib/server/geofence'
import { computeEvidenceReportHash, verifyEvidenceReviewToken } from '@/lib/server/evidence-token'
import { InvalidEvidenceImageError, validateAndPrepareEvidenceImage } from '@/lib/server/image-evidence'
import { createComplaintInSupabase } from '@/lib/supabase/db'
import { getSupabaseServer } from '@/lib/supabase/server'
import { departmentList } from '@/lib/resolver'
import { type DepartmentName, type PhotoEvidenceReview, type Priority } from '@/lib/types'

const departmentTuple = departmentList as [DepartmentName, ...DepartmentName[]]

const createComplaintSchema = z.object({
  title: z.string().trim().min(3, 'Complaint title must be at least 3 characters.').max(180),
  description: z.string().trim().max(2500).optional().default(''),
  location: z.string().trim().min(2, 'Issue location is required.').max(180),
  building: z.string().trim().min(2, 'Campus building is required.').max(120),
  isEmergency: z.boolean().optional().default(false),
  voiceUsed: z.boolean().optional().default(false),
  imageDataUrl: z.string().max(3_000_000).optional(),
  imageName: z.string().max(180).optional(),
  evidenceReviewToken: z.string().max(12_000).optional(),
  selectedStaffId: z.string().trim().min(1).max(120).optional(),
  chatbotMetadata: z
    .object({
      categoryId: z.string().max(64).optional(),
      problemId: z.string().max(64).optional(),
      followUpId: z.string().max(64).optional(),
      assignmentMode: z.enum(['auto', 'manual']).optional(),
    })
    .optional(),
  locationCheck: z.any().optional(),
  analysis: z.object({
    category: z.string().trim().min(1).max(120),
    department: z.enum(departmentTuple),
    displayDepartment: z.string().trim().max(120).optional(),
    ownerId: z.string().trim().max(120).optional().default(''),
    owner: z.string().trim().min(1).max(120),
    priority: z.enum(['critical', 'high', 'medium', 'low'] as [Priority, ...Priority[]]),
    slaHours: z.number().finite().positive().max(720),
    estimatedResolutionText: z.string().trim().min(1).max(120),
    isEmergency: z.boolean(),
    emergencyKeywords: z.array(z.string().max(60)).max(25).default([]),
    safetyRisk: z.boolean(),
    detectedLanguage: z.enum(['English', 'Hindi', 'Bilingual (Hindi + English)']).default('English'),
    summary: z.string().trim().max(1000).default(''),
    reasoning: z.string().trim().max(1500).default(''),
    selfHelp: z.array(z.string().max(300)).max(10).default([]),
    confidence: z.number().finite().min(0).max(1).default(0.9),
    similarReportsCount: z.number().int().min(0).max(10000).optional(),
    estimatedImpactStudents: z.number().int().min(0).max(50000).optional(),
    riskScore: z.number().finite().min(0).max(100).optional(),
    affectedArea: z.string().max(180).optional(),
    escalationLevel: z.string().max(180).optional(),
    similarComplaintSummary: z.string().max(500).optional(),
  }),
})

export async function POST(req: Request) {
  try {
    const session = await getServerSession()
    if (!session) {
      return Response.json({ ok: false, code: 'UNAUTHORIZED', error: 'Authentication required.' }, { status: 401 })
    }
    if (session.role !== 'student') {
      return Response.json(
        { ok: false, code: 'FORBIDDEN', error: 'Only authenticated students can submit complaints.' },
        { status: 403 },
      )
    }

    const rawBody = await req.json().catch(() => null)
    const parsed = createComplaintSchema.safeParse(rawBody)
    if (!parsed.success) {
      return Response.json(
        {
          ok: false,
          code: 'INVALID_REQUEST',
          error: parsed.error.issues[0]?.message || 'Invalid complaint submission payload.',
        },
        { status: 400 },
      )
    }

    const locationResult = validateCampusLocationSample(parsed.data.locationCheck)
    if (!locationResult.ok) {
      return Response.json(
        { ok: false, code: locationResult.code, error: locationResult.error },
        { status: locationResult.status },
      )
    }

    // Never persist or forward precise GPS coordinates after validation.
    const {
      locationCheck: _discardedLocation,
      chatbotMetadata: _chatbotMeta,
      selectedStaffId,
      evidenceReviewToken,
      ...complaintInput
    } = parsed.data
    void _discardedLocation
    void _chatbotMeta

    const sb = getSupabaseServer()
    if (!sb) {
      return Response.json(
        { ok: false, code: 'SERVICE_UNAVAILABLE', error: 'Supabase is not configured.' },
        { status: 503 },
      )
    }

    // Ensure student_id exists in users before inserting into complaints (prevents stale cookie FK violation)
    let { data: studentRow } = await sb
      .from('users')
      .select('id, name, roll_no, role')
      .eq('id', session.userId)
      .maybeSingle()

    if (!studentRow && session.email) {
      const { data: byEmail } = await sb
        .from('users')
        .select('id, name, roll_no, role')
        .eq('email', session.email)
        .maybeSingle()
      studentRow = byEmail
    }

    if (!studentRow || studentRow.role !== 'student') {
      return Response.json(
        {
          ok: false,
          code: 'ACCOUNT_NOT_FOUND',
          error: 'Your student session is no longer active in the database. Please sign in or sign up again.',
        },
        { status: 401 },
      )
    }

    let photoEvidenceReview: PhotoEvidenceReview | undefined
    if (complaintInput.imageDataUrl) {
      try {
        const validatedImage = validateAndPrepareEvidenceImage(complaintInput.imageDataUrl)
        const normalizedDescription = complaintInput.description || complaintInput.title
        const reportHash = computeEvidenceReportHash({
          title: complaintInput.title,
          description: normalizedDescription,
          location: complaintInput.location,
          building: complaintInput.building,
        })
        const verified = evidenceReviewToken
          ? verifyEvidenceReviewToken(evidenceReviewToken, {
              studentId: String(studentRow.id),
              imageHash: validatedImage.imageHash,
              reportHash,
            })
          : null

        if (verified) {
          photoEvidenceReview = {
            status: 'verified',
            ...verified,
          }
        } else {
          photoEvidenceReview = {
            status: 'awaiting_staff_review',
            analyzedAt: new Date().toISOString(),
          }
        }
      } catch (err) {
        if (err instanceof InvalidEvidenceImageError) {
          return Response.json({ ok: false, code: err.code, error: err.message }, { status: err.status })
        }
        return Response.json({ ok: false, code: 'INVALID_IMAGE', error: 'Invalid photo attachment.' }, { status: 400 })
      }
    }

    let verifiedStaffOverride:
      | { id: string; name: string; email?: string; userId?: string | null }
      | undefined

    if (selectedStaffId) {
      const { data: staffRow, error: staffErr } = await sb
        .from('staff')
        .select('id, user_id, name, email, department, active')
        .eq('id', selectedStaffId)
        .eq('department', complaintInput.analysis.department)
        .eq('active', true)
        .maybeSingle()

      if (staffErr || !staffRow) {
        return Response.json(
          {
            ok: false,
            code: 'STAFF_UNAVAILABLE',
            error:
              'The selected staff member is no longer active or eligible for this department. Please choose another staff member or select "Choose for me".',
          },
          { status: 409 },
        )
      }

      verifiedStaffOverride = {
        id: String(staffRow.id),
        name: String(staffRow.name),
        email: staffRow.email ? String(staffRow.email).trim() : undefined,
        userId: staffRow.user_id ? String(staffRow.user_id) : null,
      }
    }

    const created = await createComplaintInSupabase({
      ...complaintInput,
      description: complaintInput.description || complaintInput.title,
      studentId: String(studentRow.id),
      studentName: String(studentRow.name || session.name),
      studentRollNo: String(studentRow.roll_no || session.rollNo || 'STUDENT'),
      verifiedStaffOverride,
      photoEvidenceReview,
    })

    return Response.json({
      ok: true,
      id: created.id,
      emailNotifications: created.emailNotifications,
    })
  } catch (err) {
    return Response.json(
      {
        ok: false,
        code: 'INTERNAL_ERROR',
        error: err instanceof Error ? err.message : 'Could not save complaint to Supabase.',
      },
      { status: 500 },
    )
  }
}
