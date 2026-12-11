import { z } from 'zod'
import { getServerSession } from '@/lib/auth-session'
import { saveVoiceSessionInSupabase } from '@/lib/supabase/db'

const voiceSessionSchema = z.object({
  sessionId: z.string().min(4).max(80),
  complaintId: z.string().max(40).nullable().optional(),
  voiceTranscript: z.string().max(4000).optional().default(''),
  conversationHistory: z
    .array(z.object({ speaker: z.string(), text: z.string() }))
    .max(50)
    .optional()
    .default([]),
  aiAnalysis: z.record(z.string(), z.unknown()).optional().default({}),
  generatedTicket: z.record(z.string(), z.unknown()).optional().default({}),
  userConfirmationStatus: z.enum(['pending_review', 'confirmed', 'cancelled']),
  engine: z.string().max(64).optional().default('resolvex-campus-intelligence-engine'),
})

export async function POST(req: Request) {
  const session = await getServerSession()
  if (!session) {
    return Response.json({ ok: false, error: 'Authentication required.' }, { status: 401 })
  }

  const body = await req.json().catch(() => null)
  const parsed = voiceSessionSchema.safeParse(body)
  if (!parsed.success) {
    return Response.json({ ok: false, error: 'Invalid voice session payload.' }, { status: 400 })
  }

  const res = await saveVoiceSessionInSupabase({
    ...parsed.data,
    studentId: session.userId,
  })
  return Response.json(res, { status: res.ok ? 200 : 500 })
}
