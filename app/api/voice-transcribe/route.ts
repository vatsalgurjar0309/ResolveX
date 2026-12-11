import { z } from 'zod'
import { transcribeAudioClip } from '@/lib/ai/gemini-service'

export const maxDuration = 30

const clipSchema = z.object({
  audioBase64: z.string().min(16).max(8_000_000),
  mimeType: z.string().max(80).optional().default('audio/webm'),
})

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const parsed = clipSchema.safeParse(body)
  if (!parsed.success) {
    return Response.json({ ok: false, error: 'Invalid audio payload.' }, { status: 400 })
  }
  const result = await transcribeAudioClip(parsed.data.audioBase64, parsed.data.mimeType)
  return Response.json(result, { status: result.ok ? 200 : 200 })
}
