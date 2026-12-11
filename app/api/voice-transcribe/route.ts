import { NextResponse } from 'next/server'

export async function POST() {
  return NextResponse.json({
    ok: false,
    transcript: '',
    engine: 'resolvex-campus-intelligence-engine',
    error:
      'Audio file transcription runs locally via live Web Speech microphone capture or Text Input Mode below.',
  })
}
