import { NextResponse } from 'next/server'
import { recommendStaffWorkOffline } from '@/lib/intelligence/engine'
import { fetchCampusBootstrap } from '@/lib/supabase/db'

export async function POST() {
  try {
    const data = await fetchCampusBootstrap()
    const openTickets = data.complaints.filter((c) => c.status !== 'resolved')
    const recommendation = recommendStaffWorkOffline(openTickets)
    return NextResponse.json(recommendation)
  } catch (err) {
    console.error('[ResolvexIntelligence][/api/staff/recommend] Error:', err)
    return NextResponse.json({ error: 'Unable to compute staff recommendation.' }, { status: 500 })
  }
}
