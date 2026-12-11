import { NextResponse } from 'next/server'
import { z } from 'zod'
import { generateExecutiveBriefOffline } from '@/lib/intelligence/engine'

const insightsSchema = z.object({
  total: z.number(),
  active: z.number(),
  resolved: z.number(),
  emergencyCount: z.number(),
  escalatedCount: z.number(),
  healthScore: z.number().optional(),
  departments: z.array(
    z.object({
      name: z.string(),
      open: z.number(),
      avgHours: z.number(),
      sla: z.number(),
    }),
  ),
  topLocations: z.array(
    z.object({
      location: z.string(),
      count: z.number(),
    }),
  ),
})

export async function POST(req: Request) {
  try {
    const json = await req.json()
    const parsed = insightsSchema.safeParse(json)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid executive metrics payload.' }, { status: 400 })
    }
    const brief = generateExecutiveBriefOffline(parsed.data)
    return NextResponse.json(brief)
  } catch (err) {
    console.error('[ResolvexIntelligence][/api/insights] Unexpected error:', err)
    return NextResponse.json({ error: 'Unable to generate executive brief.' }, { status: 500 })
  }
}
