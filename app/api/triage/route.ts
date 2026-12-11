import { NextResponse } from 'next/server'
import { z } from 'zod'
import { analyzeComplaintOffline } from '@/lib/intelligence/engine'

const triageSchema = z.object({
  title: z.string().trim().min(2),
  location: z.string().trim().optional().default('Main Campus'),
  details: z.string().trim().optional(),
  isEmergency: z.boolean().optional(),
  languageHint: z.enum(['en-IN', 'hi-IN']).optional(),
  imageName: z.string().trim().max(180).optional(),
  imageSizeBytes: z.number().nonnegative().optional(),
})

export async function POST(req: Request) {
  try {
    const json = await req.json()
    const parsed = triageSchema.safeParse(json)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid complaint triage payload.' }, { status: 400 })
    }
    const analysis = await analyzeComplaintOffline(parsed.data)
    return NextResponse.json(analysis)
  } catch (err) {
    console.error('[ResolveXIntelligence][/api/triage] Unexpected error:', err)
    return NextResponse.json({ error: 'Unable to process complaint right now.' }, { status: 500 })
  }
}
