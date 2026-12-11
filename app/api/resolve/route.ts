import { getServerSession } from '@/lib/auth-session'
import { generateStaffWorkPlan } from '@/lib/ai/gemini-service'
import { ticketInputSchema } from '@/lib/resolver'

export const maxDuration = 30

export async function POST(req: Request) {
  const session = await getServerSession()
  if (!session || (session.role !== 'staff' && session.role !== 'admin')) {
    return Response.json({ error: 'Staff or Admin authentication required.' }, { status: 403 })
  }

  const parsed = ticketInputSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return Response.json({ error: 'Invalid ticket payload.' }, { status: 400 })
  }
  const plan = await generateStaffWorkPlan(parsed.data)
  return Response.json(plan)
}
