import { NextResponse } from 'next/server'
import { z } from 'zod'
import {
  analyzeComplaintOffline,
  processVoiceIntakeWithEngine,
  type VoiceCollectedFields,
  type VoiceTurn,
} from '@/lib/intelligence/engine'

const reanalyzeSchema = z.object({
  mode: z.literal('reanalyze'),
  title: z.string().trim().min(2),
  location: z.string().trim().optional().default('Main Campus'),
  details: z.string().trim().optional(),
  isEmergency: z.boolean().optional(),
  languageHint: z.enum(['en-IN', 'hi-IN']).optional(),
})

const turnSchema = z.object({
  mode: z.literal('turn').optional(),
  utterance: z.string().trim().min(1),
  history: z
    .array(
      z.object({
        speaker: z.enum(['student', 'operator']),
        text: z.string(),
      }),
    )
    .default([]),
  collected: z.record(z.string(), z.unknown()).optional(),
  languageHint: z.enum(['en-IN', 'hi-IN']).optional(),
})

export async function POST(req: Request) {
  try {
    const body = await req.json()

    if (body && typeof body === 'object' && body.mode === 'reanalyze') {
      const parsedRe = reanalyzeSchema.safeParse(body)
      if (!parsedRe.success) {
        return NextResponse.json({ error: 'Invalid ticket update payload.' }, { status: 400 })
      }
      const analysis = await analyzeComplaintOffline({
        title: parsedRe.data.title,
        location: parsedRe.data.location,
        details: parsedRe.data.details,
        isEmergency: parsedRe.data.isEmergency,
        languageHint: parsedRe.data.languageHint,
      })
      const debugTrace = {
        engineName: 'Resolvex Campus Intelligence Engine' as const,
        matchedScenario: analysis.category,
        userTranscript: `${parsedRe.data.title} (${parsedRe.data.location})`,
        memorySnapshot: {
          title: parsedRe.data.title,
          locationCombined: parsedRe.data.location,
        },
        parsedTicketData: {
          category: analysis.category,
          department: analysis.displayDepartment ?? analysis.department,
          priority: analysis.priorityLabel ?? analysis.priority,
          eta: analysis.estimatedResolutionText,
          riskScore: analysis.riskScore,
          confidence: analysis.confidence,
        },
      }
      console.info('[ResolvexIntelligence][/api/voice-intake][reanalyze]', debugTrace)
      return NextResponse.json({
        ok: true,
        analysis,
        engine: 'resolvex-campus-intelligence-engine',
        debugTrace,
      })
    }

    const parsed = turnSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Please provide a non-empty complaint message.' }, { status: 400 })
    }

    const response = await processVoiceIntakeWithEngine({
      utterance: parsed.data.utterance,
      history: parsed.data.history as VoiceTurn[],
      collected: parsed.data.collected as Partial<VoiceCollectedFields> | undefined,
      languageHint: parsed.data.languageHint,
    })

    console.info('[ResolvexIntelligence][/api/voice-intake][turn]', {
      userTranscript: response.debugTrace.userTranscript,
      status: response.status,
      matchedScenario: response.debugTrace.matchedScenario,
      askedKeys: response.collected.askedKeys,
      parsedTicketData: response.debugTrace.parsedTicketData,
    })

    return NextResponse.json(response)
  } catch (err) {
    console.error('[ResolvexIntelligence][/api/voice-intake] Unexpected error:', err)
    return NextResponse.json(
      { error: 'Unable to analyze complaint right now.' },
      { status: 500 },
    )
  }
}
