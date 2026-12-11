import crypto from 'node:crypto'
import { z } from 'zod'
import { getSessionSecret } from '@/lib/auth-session'
import type { EvidenceIntegrity, EvidenceRelevance, PhotoEvidenceAnalysis } from '@/lib/types'

export const EVIDENCE_RELEVANCE_OPTIONS = [
  'Supports the report',
  'Partially supports the report',
  'Doesn’t show the reported issue',
  'Can’t assess',
] as const satisfies readonly EvidenceRelevance[]

export const EVIDENCE_INTEGRITY_OPTIONS = [
  'No obvious signs of alteration',
  'Possible alteration — staff review',
  'Can’t assess from the image',
] as const satisfies readonly EvidenceIntegrity[]

export const photoEvidenceModelOutputSchema = z.object({
  relevance: z.enum(EVIDENCE_RELEVANCE_OPTIONS),
  imageIntegrity: z.enum(EVIDENCE_INTEGRITY_OPTIONS),
  visibleObservations: z.string().trim().min(1).max(400),
  reason: z.string().trim().min(1).max(400),
  suggestedNextStep: z.string().trim().max(400).default(''),
})

export type PhotoEvidenceModelOutput = z.infer<typeof photoEvidenceModelOutputSchema>

interface EvidenceTokenPayload {
  v: 1
  studentId: string
  imageHash: string
  reportHash: string
  review: PhotoEvidenceAnalysis
  exp: number
}

const TOKEN_TTL_MS = 30 * 60 * 1000 // 30 minutes

/**
 * Canonical SHA-256 hash of the report fields used for photo evidence analysis.
 * Device coordinates and student PII are explicitly excluded.
 */
export function computeEvidenceReportHash(input: {
  title: string
  description?: string
  location: string
  building: string
}): string {
  const canonical = JSON.stringify({
    title: input.title.trim(),
    description: (input.description ?? '').trim(),
    location: input.location.trim(),
    building: input.building.trim(),
  })
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex')
}

function signEvidencePayload(encoded: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(`evidence:${encoded}`)
    .digest('base64url')
}

export function createEvidenceReviewToken(params: {
  studentId: string
  imageHash: string
  reportHash: string
  review: PhotoEvidenceAnalysis
}): string {
  const payload: EvidenceTokenPayload = {
    v: 1,
    studentId: params.studentId,
    imageHash: params.imageHash,
    reportHash: params.reportHash,
    review: params.review,
    exp: Date.now() + TOKEN_TTL_MS,
  }
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const sig = signEvidencePayload(encoded)
  return `${encoded}.${sig}`
}

export function verifyEvidenceReviewToken(
  token: string,
  expected: { studentId: string; imageHash: string; reportHash: string },
): PhotoEvidenceAnalysis | null {
  if (!token || typeof token !== 'string') return null
  if (process.env.NODE_ENV === 'production' && !process.env.AUTH_SESSION_SECRET?.trim()) {
    return null
  }

  const dotIdx = token.indexOf('.')
  if (dotIdx <= 0) return null
  const encoded = token.slice(0, dotIdx)
  const providedSig = token.slice(dotIdx + 1)
  if (!encoded || !providedSig) return null

  let expectedSig: string
  try {
    expectedSig = signEvidencePayload(encoded)
  } catch {
    return null
  }

  const a = Buffer.from(providedSig)
  const b = Buffer.from(expectedSig)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as EvidenceTokenPayload
    if (
      parsed?.v !== 1 ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now() ||
      parsed.studentId !== expected.studentId ||
      parsed.imageHash !== expected.imageHash ||
      parsed.reportHash !== expected.reportHash
    ) {
      return null
    }

    const validatedReview = photoEvidenceModelOutputSchema.safeParse(parsed.review)
    if (!validatedReview.success) return null

    return {
      ...validatedReview.data,
      analyzedAt: typeof parsed.review.analyzedAt === 'string' ? parsed.review.analyzedAt : new Date().toISOString(),
      model: typeof parsed.review.model === 'string' ? parsed.review.model : undefined,
    }
  } catch {
    return null
  }
}
