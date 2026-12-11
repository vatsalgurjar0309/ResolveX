import { z } from 'zod'
import { getServerSession } from '@/lib/auth-session'
import { analyzePhotoEvidenceWithGemini } from '@/lib/ai/gemini-photo-evidence'
import { computeEvidenceReportHash, createEvidenceReviewToken } from '@/lib/server/evidence-token'
import { InvalidEvidenceImageError, validateAndPrepareEvidenceImage } from '@/lib/server/image-evidence'
import { checkStudentRateLimit } from '@/lib/server/rate-limit'

export const maxDuration = 30

const analyzeEvidenceRequestSchema = z
  .object({
    imageDataUrl: z.string().min(1, 'Photo attachment is required.').max(3_000_000, 'Image exceeds 2 MB upload limit.'),
    title: z.string().trim().max(180).optional().default(''),
    description: z.string().trim().max(2000).optional().default(''),
    location: z.string().trim().min(2, 'Campus building or room detail is required.').max(160),
    building: z.string().trim().min(2, 'Campus building is required.').max(100),
  })
  .refine((data) => data.title.trim().length >= 3 || data.description.trim().length >= 3, {
    message: 'Add a short issue title or description before checking this photo.',
    path: ['title'],
  })

export async function POST(req: Request) {
  const session = await getServerSession()
  if (!session) {
    return Response.json({ ok: false, code: 'UNAUTHORIZED', error: 'Authentication required.' }, { status: 401 })
  }
  if (session.role !== 'student') {
    return Response.json(
      { ok: false, code: 'FORBIDDEN', error: 'Only authenticated students can analyze photo evidence.' },
      { status: 403 },
    )
  }

  const rateLimit = checkStudentRateLimit(session.userId, 'evidence-analyze', 12, 60_000)
  if (!rateLimit.allowed) {
    return Response.json(
      {
        ok: false,
        code: 'RATE_LIMITED',
        error: `Too many photo checks in a short window. Wait ${rateLimit.retryAfterSeconds}s or submit for staff review.`,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
      },
    )
  }

  const body = await req.json().catch(() => null)
  const parsed = analyzeEvidenceRequestSchema.safeParse(body)
  if (!parsed.success) {
    return Response.json(
      {
        ok: false,
        code: 'INVALID_REQUEST',
        error: parsed.error.issues[0]?.message || 'Invalid photo evidence request.',
      },
      { status: 400 },
    )
  }

  let validatedImage
  try {
    validatedImage = validateAndPrepareEvidenceImage(parsed.data.imageDataUrl)
  } catch (err) {
    if (err instanceof InvalidEvidenceImageError) {
      return Response.json({ ok: false, code: err.code, error: err.message }, { status: err.status })
    }
    return Response.json({ ok: false, code: 'INVALID_IMAGE', error: 'Invalid photo attachment.' }, { status: 400 })
  }

  const normalizedTitle = parsed.data.title.trim() || parsed.data.description.trim().slice(0, 120)
  const normalizedDescription = parsed.data.description.trim() || normalizedTitle
  const reportHash = computeEvidenceReportHash({
    title: normalizedTitle,
    description: normalizedDescription,
    location: parsed.data.location,
    building: parsed.data.building,
  })

  const geminiRes = await analyzePhotoEvidenceWithGemini({
    title: normalizedTitle,
    description: normalizedDescription,
    location: parsed.data.location,
    building: parsed.data.building,
    mimeType: validatedImage.mimeType,
    strippedBase64: validatedImage.strippedBase64,
  })

  if (!geminiRes.ok) {
    const status = geminiRes.code === 'TIMEOUT' ? 504 : geminiRes.code === 'RATE_LIMITED' ? 429 : 503
    return Response.json({ ok: false, code: geminiRes.code, error: geminiRes.error }, { status })
  }

  const review = {
    ...geminiRes.data,
    analyzedAt: new Date().toISOString(),
    model: geminiRes.model,
  }

  const reviewToken = createEvidenceReviewToken({
    studentId: session.userId,
    imageHash: validatedImage.imageHash,
    reportHash,
    review,
  })

  return Response.json({
    ok: true,
    review,
    reviewToken,
    imageHash: validatedImage.imageHash,
    reportHash,
  })
}
