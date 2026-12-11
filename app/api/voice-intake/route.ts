import { z } from 'zod'
import { processVoiceIntakeTurn } from '@/lib/ai/gemini-service'
import type { DynamicVoiceSlot, VoiceCollectedFields } from '@/lib/voice-intake-engine'

export const maxDuration = 30

const dynamicSlots: [DynamicVoiceSlot, ...DynamicVoiceSlot[]] = [
  'issue',
  'location',
  'smoke_or_fire',
  'confirm_emergency',
  'class_affected',
  'water_contamination',
  'affected_area',
  'injured_status',
  'when_started',
  'safety_risk',
  'severity_impact',
]

const voiceIntakeRequestSchema = z.object({
  utterance: z.string().trim().min(1).max(1200),
  lastAskedSlot: z.enum(dynamicSlots).optional(),
  languageHint: z.enum(['en-IN', 'hi-IN']).optional(),
  history: z
    .array(
      z.object({
        speaker: z.enum(['student', 'operator']),
        text: z.string(),
      }),
    )
    .max(30)
    .optional()
    .default([]),
  collected: z.record(z.string(), z.unknown()).optional(),
})

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const parsed = voiceIntakeRequestSchema.safeParse(body)
  if (!parsed.success) {
    return Response.json(
      { error: 'Please speak or enter a brief description of the campus issue.' },
      { status: 400 },
    )
  }

  const result = await processVoiceIntakeTurn({
    utterance: parsed.data.utterance,
    history: parsed.data.history,
    lastAskedSlot: parsed.data.lastAskedSlot,
    languageHint: parsed.data.languageHint,
    collected: parsed.data.collected as Partial<VoiceCollectedFields> | undefined,
  })
  return Response.json(result)
}
