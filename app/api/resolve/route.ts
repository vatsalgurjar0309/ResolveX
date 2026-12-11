import { NextResponse } from 'next/server'
import { z } from 'zod'
import { generateStaffWorkPlanOffline } from '@/lib/intelligence/engine'

const resolveSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(1),
  location: z.string().trim().optional().default('Main Campus'),
  category: z.string().trim().optional().default('General Campus Support'),
  department: z.enum(['Electrical', 'Plumbing', 'IT', 'Hostel', 'Administration', 'Security']),
  priority: z.enum(['critical', 'high', 'medium', 'low']),
})

export async function POST(req: Request) {
  try {
    const json = await req.json()
    const parsed = resolveSchema.safeParse(json)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid work-plan request payload.' }, { status: 400 })
    }
    const plan = generateStaffWorkPlanOffline(parsed.data)
    return NextResponse.json(plan)
  } catch (err) {
    console.error('[ResolvexIntelligence][/api/resolve] Unexpected error:', err)
    return NextResponse.json({ error: 'Unable to prepare staff work plan.' }, { status: 500 })
  }
}
