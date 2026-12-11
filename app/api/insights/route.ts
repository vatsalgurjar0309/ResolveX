import { z } from 'zod'
import { getServerSession } from '@/lib/auth-session'
import { generateExecutiveBrief } from '@/lib/ai/gemini-service'

export const maxDuration = 30

const requestSchema = z
  .object({
    total: z.number(),
    active: z.number(),
    resolved: z.number(),
    emergencyCount: z.number(),
    escalatedCount: z.number(),
    healthScore: z.number().optional().default(90),
    departments: z.array(
      z.object({
        name: z.string(),
        open: z.number(),
        avgHours: z.number(),
        sla: z.number(),
      }),
    ),
    topLocations: z.array(z.object({ location: z.string(), count: z.number() })),
  })
  .optional()

export async function POST(req: Request) {
  const session = await getServerSession()
  if (!session || session.role !== 'admin') {
    return Response.json({ error: 'Admin / Principal authentication required.' }, { status: 403 })
  }

  const body = await req.json().catch(() => undefined)
  const parsed = requestSchema.safeParse(body)
  const payload =
    parsed.success && parsed.data
      ? parsed.data
      : {
          total: 0,
          active: 0,
          resolved: 0,
          emergencyCount: 0,
          escalatedCount: 0,
          healthScore: 100,
          departments: [],
          topLocations: [],
        }

  const brief = await generateExecutiveBrief(payload)
  return Response.json(brief)
}
