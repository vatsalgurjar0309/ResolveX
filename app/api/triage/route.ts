import { analyzeComplaintFull } from '@/lib/ai/gemini-service'
import { complaintInputSchema } from '@/lib/resolver'

export const maxDuration = 30

export async function POST(req: Request) {
  const parsed = complaintInputSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return Response.json({ error: 'Please add a short issue description and select a location.' }, { status: 400 })
  }

  const analysis = await analyzeComplaintFull(parsed.data)
  return Response.json(analysis)
}
