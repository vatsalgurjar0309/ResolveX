import { GoogleGenAI } from '@google/genai'
import {
  analyzeComplaintLocally,
  generateAdminInsightsLocally,
  generateResolutionPlanLocally,
} from '@/lib/ai-engine'
import {
  buildVoiceStructuredDescription,
  extractEmergencySignals,
  normalizeFallbackBuilding,
  processVoiceIntakeLocally,
  type DynamicVoiceSlot,
  type VoiceCollectedFields,
  type VoiceDomainTopic,
  type VoiceIntakeResult,
  type VoiceTurn,
} from '@/lib/voice-intake-engine'
import { getSimilarComplaintContextFromSupabase } from '@/lib/supabase/db'
import { departmentDirectory, departmentList } from '@/lib/resolver'
import {
  campusBuildings,
  type AdminInsights,
  type Complaint,
  type DepartmentName,
  type Priority,
  type ResolutionPlan,
  type TriageAnalysis,
} from '@/lib/types'

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-4-hydrogen'

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 8)
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) return null
  return new GoogleGenAI({ apiKey })
}

async function runGeminiStructured<T>(
  systemInstruction: string,
  prompt: string,
  schema: Record<string, unknown>,
): Promise<T | null> {
  const ai = getGeminiClient()
  if (!ai) return null

  const candidateModels = Array.from(new Set([DEFAULT_MODEL, 'gemini-2.5-flash']))
  for (const model of candidateModels) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseJsonSchema: schema,
        },
      })
      const text = response.text
      if (text) return JSON.parse(text) as T
    } catch (err) {
      // Try interactions API specifically if model uses interactions endpoint, otherwise log cleanly
      if (model === 'gemini-4-hydrogen') {
        try {
          const interaction = await ai.interactions.create({
            model,
            system_instruction: systemInstruction,
            input: prompt,
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema,
            },
          })
          const text = interaction.output_text
          if (text) return JSON.parse(text) as T
        } catch {
          // continue cleanly
        }
      }
      console.warn(`[GeminiService] Model ${model} unavailable:`, err instanceof Error ? err.message : err)
    }
  }
  return null
}

export interface ComplaintAnalysisInput {
  title: string
  location: string
  details?: string
  isEmergency?: boolean
  languageHint?: 'en-IN' | 'hi-IN'
}

export interface FullAiAnalysis extends TriageAnalysis {
  similarReportsCount: number
  estimatedImpactStudents: number
  engine: 'gemini' | 'local-fallback'
}

const fullAnalysisJsonSchema = {
  type: 'object',
  properties: {
    category: { type: 'string' },
    department: { type: 'string', enum: departmentList },
    priority: { type: 'string', enum: ['critical', 'high', 'medium', 'low'] },
    slaHours: { type: 'integer' },
    estimatedResolutionText: { type: 'string' },
    escalationLevel: { type: 'string' },
    summary: { type: 'string' },
    reasoning: { type: 'string' },
    safetyRisk: { type: 'boolean' },
    isEmergency: { type: 'boolean' },
    emergencyKeywords: { type: 'array', items: { type: 'string' } },
    confidence: { type: 'number' },
    riskScore: { type: 'integer' },
    affectedArea: { type: 'string' },
    detectedLanguage: { type: 'string', enum: ['English', 'Hindi', 'Bilingual (Hindi + English)'] },
    selfHelp: { type: 'array', items: { type: 'string' } },
    insightsObservations: { type: 'array', items: { type: 'string' } },
    similarReportsCount: { type: 'integer' },
    similarComplaintSummary: { type: 'string' },
    estimatedImpactStudents: { type: 'integer' },
  },
  required: [
    'category',
    'department',
    'priority',
    'slaHours',
    'estimatedResolutionText',
    'escalationLevel',
    'summary',
    'reasoning',
    'safetyRisk',
    'isEmergency',
    'emergencyKeywords',
    'confidence',
    'riskScore',
    'affectedArea',
    'detectedLanguage',
    'selfHelp',
    'insightsObservations',
    'similarReportsCount',
    'similarComplaintSummary',
    'estimatedImpactStudents',
  ],
}

/**
 * Unified Gemini analysis combining Classification, Priority Prediction,
 * Department Assignment, Emergency Detection, Risk Scoring, and Historical Context.
 */
export async function analyzeComplaintFull(input: ComplaintAnalysisInput): Promise<FullAiAnalysis> {
  const geminiResult = await runGeminiStructured<Omit<FullAiAnalysis, 'owner' | 'engine'>>(
    `You are CampusResolve AI for Acropolis Institute of Technology.
Analyze campus student complaints written in English, Hindi (Devanagari), or Hinglish.
Infer the most accurate category (Electrical, Plumbing, IT, WiFi & Network, Lost ID Card, Hostel, Library, Security, Medical, Administration, Furniture, Infrastructure, or any specific inferred category).
Assign exactly one department owner queue from: ${departmentList.join(', ')}.
Priority rules:
- critical: Fire, sparks, smoke, electrical hazards, security threats, medical emergencies, gas leak, lift entrapment (SLA 2-4h, riskScore 85-99)
- high: Water leakage, contaminated water tank, WiFi outage affecting students/classes (SLA 4-12h, riskScore 65-84)
- medium: Broken furniture, projector/equipment issues (SLA 12-48h, riskScore 35-64)
- low: Lost ID, routine general requests (SLA 48-72h, riskScore 10-34)
Provide safetyRisk, affectedArea, confidence (0.75-0.99), riskScore (0-100), escalationLevel recommendation, and 1-3 safe precautions.`,
    `Title: ${input.title}\nLocation: ${input.location}\nDetails: ${input.details || '(none)'}\nEmergency Flag: ${Boolean(input.isEmergency)}\nLanguage Hint: ${input.languageHint ?? 'auto'}`,
    fullAnalysisJsonSchema,
  )

  if (geminiResult) {
    const dept = departmentDirectory[geminiResult.department] ?? departmentDirectory.Administration
    const dbSimilar = await getSimilarComplaintContextFromSupabase({
      department: geminiResult.department,
      building: input.location.split('·')[0].trim(),
    })
    return {
      ...geminiResult,
      priority: input.isEmergency ? 'critical' : geminiResult.priority,
      isEmergency: Boolean(input.isEmergency || geminiResult.isEmergency),
      confidence: Math.min(0.99, Math.max(0.7, Number(geminiResult.confidence) || 0.92)),
      similarReportsCount: dbSimilar.count > 0 ? dbSimilar.count : geminiResult.similarReportsCount,
      similarComplaintSummary: dbSimilar.count > 0 ? dbSimilar.summary : geminiResult.similarComplaintSummary,
      owner: dept.owner,
      engine: 'gemini',
    }
  }

  const local = analyzeComplaintLocally(input)
  const dbSimilar = await getSimilarComplaintContextFromSupabase({
    department: local.department,
    building: input.location.split('·')[0].trim(),
  })
  return {
    ...local,
    similarReportsCount: dbSimilar.count > 0 ? dbSimilar.count : local.similarReportsCount ?? (local.isEmergency ? 14 : 6),
    similarComplaintSummary: dbSimilar.count > 0 ? dbSimilar.summary : local.similarComplaintSummary,
    estimatedImpactStudents: local.estimatedImpactStudents ?? (local.isEmergency ? 26 : 12),
    engine: 'local-fallback',
  }
}

/** 1. Complaint Classification */
export async function classifyComplaint(input: ComplaintAnalysisInput) {
  const full = await analyzeComplaintFull(input)
  return {
    category: full.category,
    detectedLanguage: full.detectedLanguage,
    summary: full.summary,
    confidence: full.confidence,
    engine: full.engine,
  }
}

/** 2. Priority Prediction */
export async function predictPriority(input: ComplaintAnalysisInput) {
  const full = await analyzeComplaintFull(input)
  return {
    priority: full.priority,
    safetyRisk: full.safetyRisk,
    reasoning: full.reasoning,
    confidence: full.confidence,
    engine: full.engine,
  }
}

/** 3. Department Assignment */
export async function assignDepartment(input: ComplaintAnalysisInput) {
  const full = await analyzeComplaintFull(input)
  return {
    department: full.department,
    owner: full.owner,
    reasoning: full.reasoning,
    engine: full.engine,
  }
}

/** 4. Emergency Detection */
export async function detectEmergency(input: ComplaintAnalysisInput) {
  const full = await analyzeComplaintFull(input)
  return {
    isEmergency: full.isEmergency,
    emergencyKeywords: full.emergencyKeywords,
    safetyRisk: full.safetyRisk,
    escalationRecommended: full.isEmergency || full.priority === 'critical',
    engine: full.engine,
  }
}

/** 5. Resolution Time Estimation */
export async function estimateResolutionTime(input: ComplaintAnalysisInput) {
  const full = await analyzeComplaintFull(input)
  return {
    slaHours: full.slaHours,
    estimatedResolutionText: full.estimatedResolutionText,
    estimatedImpactStudents: full.estimatedImpactStudents,
    similarReportsCount: full.similarReportsCount,
    engine: full.engine,
  }
}

/** Staff AI Resolution Fix Plan */
export async function generateStaffWorkPlan(ticket: {
  id: string
  title: string
  description?: string
  location: string
  category: string
  department: DepartmentName
  priority: Priority
}): Promise<ResolutionPlan & { engine: 'gemini' | 'local-fallback' }> {
  const geminiPlan = await runGeminiStructured<ResolutionPlan>(
    `You assist university maintenance & IT technicians at Acropolis Institute of Technology.
Produce a concise likely diagnosis, clear safety precaution, 2-5 ordered repair steps, required materials, estimated hours, and a warm 1-2 sentence student update.`,
    `Ticket ${ticket.id} (${ticket.priority} priority, ${ticket.department}, ${ticket.category})\nIssue: ${ticket.title}\nDescription: ${ticket.description || '(none)'}\nLocation: ${ticket.location}`,
    {
      type: 'object',
      properties: {
        diagnosis: { type: 'string' },
        safetyNote: { type: 'string' },
        estimatedHours: { type: 'number' },
        materials: { type: 'array', items: { type: 'string' } },
        studentUpdate: { type: 'string' },
        steps: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              detail: { type: 'string' },
            },
            required: ['title', 'detail'],
          },
        },
      },
      required: ['diagnosis', 'safetyNote', 'estimatedHours', 'materials', 'studentUpdate', 'steps'],
    },
  )

  if (geminiPlan) {
    return { ...geminiPlan, engine: 'gemini' }
  }
  return { ...generateResolutionPlanLocally(ticket), engine: 'local-fallback' }
}

/** Staff Command Center Right-Panel Work Recommendation */
export interface StaffWorkRecommendation {
  recommendedTicketId: string
  headline: string
  rationale: string
  safetyRiskDetected: boolean
  estimatedImpactStudents: number
  suggestedOrder: string[]
  engine: 'gemini' | 'local-fallback'
}

export async function recommendStaffWork(openTickets: Complaint[]): Promise<StaffWorkRecommendation> {
  if (openTickets.length === 0) {
    return {
      recommendedTicketId: '',
      headline: 'All assigned tickets are resolved.',
      rationale: 'No open complaints currently require dispatch.',
      safetyRiskDetected: false,
      estimatedImpactStudents: 0,
      suggestedOrder: [],
      engine: 'local-fallback',
    }
  }

  const prioritized = [...openTickets].sort((a, b) => {
    if (a.escalationTier !== b.escalationTier) return b.escalationTier - a.escalationTier
    if (a.isEmergency !== b.isEmergency) return a.isEmergency ? -1 : 1
    const rank = { critical: 0, high: 1, medium: 2, low: 3 }
    return rank[a.priority] - rank[b.priority]
  })
  const top = prioritized[0]

  const geminiRec = await runGeminiStructured<Omit<StaffWorkRecommendation, 'engine'>>(
    `You are an operations dispatcher helping campus maintenance staff choose which ticket to visit first.
Keep recommendations crisp, specific, and calm.`,
    JSON.stringify(
      prioritized.slice(0, 6).map((t) => ({
        id: t.id,
        title: t.title,
        priority: t.priority,
        department: t.department,
        location: t.location,
        hoursElapsed: t.hoursElapsed,
        slaHours: t.slaHours,
        safetyRisk: t.safetyRisk,
        estimatedImpactStudents: t.estimatedImpactStudents ?? 12,
      })),
    ),
    {
      type: 'object',
      properties: {
        recommendedTicketId: { type: 'string' },
        headline: { type: 'string' },
        rationale: { type: 'string' },
        safetyRiskDetected: { type: 'boolean' },
        estimatedImpactStudents: { type: 'integer' },
        suggestedOrder: { type: 'array', items: { type: 'string' } },
      },
      required: [
        'recommendedTicketId',
        'headline',
        'rationale',
        'safetyRiskDetected',
        'estimatedImpactStudents',
        'suggestedOrder',
      ],
    },
  )

  if (geminiRec) {
    return { ...geminiRec, engine: 'gemini' }
  }

  return {
    recommendedTicketId: top.id,
    headline: `Issue ${top.id} should be visited first.`,
    rationale: top.safetyRisk
      ? `Detected safety risk in ${top.location}. ${top.aiReasoning}`
      : `${top.priority.toUpperCase()} priority in ${top.location} (${top.hoursElapsed}h / ${top.slaHours}h SLA).`,
    safetyRiskDetected: top.safetyRisk,
    estimatedImpactStudents: top.estimatedImpactStudents ?? (top.priority === 'critical' ? 26 : 14),
    suggestedOrder: prioritized.slice(0, 4).map((t) => t.id),
    engine: 'local-fallback',
  }
}

/** 6. Admin AI Executive Brief */
export async function generateExecutiveBrief(payload: {
  total: number
  active: number
  resolved: number
  emergencyCount: number
  escalatedCount: number
  healthScore: number
  departments: { name: string; open: number; avgHours: number; sla: number }[]
  topLocations: { location: string; count: number }[]
}): Promise<AdminInsights & { engine: 'gemini' | 'local-fallback' }> {
  const geminiBrief = await runGeminiStructured<AdminInsights>(
    `You are an operations analyst writing a concise executive brief for the Principal and Dean of Students at Acropolis Institute of Technology.
Cite exact numbers, highlight SLA risks, identify hotspot buildings, and propose 2-3 specific actions for department heads.`,
    JSON.stringify(payload),
    {
      type: 'object',
      properties: {
        headline: { type: 'string' },
        summaryBullets: { type: 'array', items: { type: 'string' } },
        recommendedPriority: { type: 'string' },
        findings: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              detail: { type: 'string' },
              severity: { type: 'string', enum: ['risk', 'watch', 'positive'] },
              department: { type: 'string' },
            },
            required: ['title', 'detail', 'severity', 'department'],
          },
        },
        recommendations: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              action: { type: 'string' },
              owner: { type: 'string' },
              impact: { type: 'string' },
            },
            required: ['action', 'owner', 'impact'],
          },
        },
      },
      required: ['headline', 'summaryBullets', 'recommendedPriority', 'findings', 'recommendations'],
    },
  )

  if (geminiBrief) {
    return { ...geminiBrief, engine: 'gemini' }
  }
  return { ...generateAdminInsightsLocally(payload), engine: 'local-fallback' }
}

export interface VoiceIntakeApiResponse extends VoiceIntakeResult {
  analysis?: FullAiAnalysis
  engine: 'gemini' | 'local-fallback'
}

/** 7. Dynamic Gemini-First Conversational Helpdesk Operator Turn (English / Hindi / Hinglish) */
export async function processVoiceIntakeTurn(input: {
  utterance: string
  history: VoiceTurn[]
  collected?: Partial<VoiceCollectedFields>
  lastAskedSlot?: DynamicVoiceSlot
  languageHint?: 'en-IN' | 'hi-IN'
}): Promise<VoiceIntakeApiResponse> {
  // Gemini receives full conversation history and decides dynamically what is known vs missing (no decision-tree hints)
  const geminiTurn = await runGeminiStructured<{
    status: 'needs_info' | 'ready_for_review'
    nextQuestion: string
    targetSlot?: DynamicVoiceSlot
    title: string
    issueSummary: string
    domainTopic: VoiceDomainTopic
    building: string
    exactSpot: string
    startedWhen: string
    severityNote: string
    safetyOrImpact: string
    affectedArea: string
    safetyConcern: boolean | null
    visibleSmokeOrFire: boolean | null
    confirmEmergency: boolean | null
    classAffected: boolean | null
    waterContaminated: boolean | null
    language: 'English' | 'Hindi' | 'Bilingual (Hindi + English)'
    emergencyDetected: boolean
    emergencySignals: string[]
  }>(
    `You are RESOLVEX Voice Operator, an empathetic human campus helpdesk executive at Acropolis Institute of Technology.
Drive this phone-call conversation naturally with full memory of earlier turns:
- Understand English, Hindi (Devanagari), and Hinglish naturally; respond in clear natural English or Hinglish matching caller clarity.
- Support Electrical, Plumbing, IT, WiFi, Lost ID Card, Hostel, Library, Security, Medical, Administration, Furniture, Infrastructure, and any new custom issue inferred cleanly.
- NEVER use a rigid questionnaire. Assess what details the student already gave (e.g. if Block C, Room 214, Lecture Hall 4, or student count was already stated, DO NOT re-ask it).
- Decide dynamically which single critical missing detail (floor/room, affected student count/area, smoke/fire check, start time, or safety risk) should be asked next.
- If an electrical spark / fire / smoke / medical / security hazard is confirmed, warn that it is Critical and ask confirmation before generating an emergency ticket.
- Only set status="ready_for_review" once enough actionable facts exist (and after emergency confirmation if critical).
- Keep nextQuestion brief and natural like a live phone operator (1-2 short sentences).`,
    JSON.stringify({
      callerUtterance: input.utterance,
      conversationHistory: input.history,
      rememberedState: input.collected ?? {},
      knownCampusBuildings: campusBuildings,
    }),
    {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['needs_info', 'ready_for_review'] },
        nextQuestion: { type: 'string' },
        targetSlot: {
          type: 'string',
          enum: [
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
          ],
        },
        title: { type: 'string' },
        issueSummary: { type: 'string' },
        domainTopic: { type: 'string' },
        building: { type: 'string' },
        exactSpot: { type: 'string' },
        startedWhen: { type: 'string' },
        severityNote: { type: 'string' },
        safetyOrImpact: { type: 'string' },
        affectedArea: { type: 'string' },
        safetyConcern: { type: ['boolean', 'null'] },
        visibleSmokeOrFire: { type: ['boolean', 'null'] },
        confirmEmergency: { type: ['boolean', 'null'] },
        classAffected: { type: ['boolean', 'null'] },
        waterContaminated: { type: ['boolean', 'null'] },
        language: { type: 'string', enum: ['English', 'Hindi', 'Bilingual (Hindi + English)'] },
        emergencyDetected: { type: 'boolean' },
        emergencySignals: { type: 'array', items: { type: 'string' } },
      },
      required: [
        'status',
        'nextQuestion',
        'title',
        'issueSummary',
        'building',
        'exactSpot',
        'startedWhen',
        'safetyOrImpact',
        'affectedArea',
        'language',
        'emergencyDetected',
        'emergencySignals',
      ],
    },
  )

  let merged: VoiceIntakeResult
  let engine: 'gemini' | 'local-fallback' = 'local-fallback'

  if (geminiTurn) {
    engine = 'gemini'
    const combinedText = [input.collected?.rawDetails, input.utterance].filter(Boolean).join(' · ')
    const hardSignals = extractEmergencySignals(combinedText)
    const emergencyDetected = Boolean(geminiTurn.emergencyDetected || hardSignals.length > 0)
    const building = geminiTurn.building || input.collected?.building || ''
    const exactSpot = geminiTurn.exactSpot || input.collected?.exactSpot || ''
    const collected: VoiceCollectedFields = {
      title: geminiTurn.title || geminiTurn.issueSummary,
      issueSummary: geminiTurn.issueSummary || input.collected?.issueSummary || '',
      rawDetails: combinedText,
      domainTopic: geminiTurn.domainTopic || input.collected?.domainTopic || 'custom_other',
      building,
      buildingHint: input.collected?.buildingHint || '',
      exactSpot,
      locationCombined: [building, exactSpot].filter(Boolean).join(' · '),
      startedWhen: geminiTurn.startedWhen || input.collected?.startedWhen || '',
      severityNote: geminiTurn.severityNote || input.collected?.severityNote || '',
      safetyOrImpact: geminiTurn.safetyOrImpact || input.collected?.safetyOrImpact || '',
      affectedArea: geminiTurn.affectedArea || input.collected?.affectedArea || '',
      additionalNotes: input.collected?.additionalNotes || '',
      safetyConcern: emergencyDetected
        ? true
        : geminiTurn.safetyConcern !== undefined
          ? geminiTurn.safetyConcern
          : input.collected?.safetyConcern ?? null,
      visibleSmokeOrFire:
        geminiTurn.visibleSmokeOrFire !== undefined
          ? geminiTurn.visibleSmokeOrFire
          : input.collected?.visibleSmokeOrFire ?? null,
      confirmEmergency:
        geminiTurn.confirmEmergency !== undefined
          ? geminiTurn.confirmEmergency
          : input.collected?.confirmEmergency ?? null,
      classAffected:
        geminiTurn.classAffected !== undefined ? geminiTurn.classAffected : input.collected?.classAffected ?? null,
      waterContaminated:
        geminiTurn.waterContaminated !== undefined
          ? geminiTurn.waterContaminated
          : input.collected?.waterContaminated ?? null,
      askedSlots: input.collected?.askedSlots ?? [],
      turnNotes: input.collected?.turnNotes ?? {},
      language: geminiTurn.language || input.collected?.language || 'English',
    }

    const hasMinimalLocation = Boolean(collected.building || collected.exactSpot)
    const ready = geminiTurn.status === 'ready_for_review' && Boolean(collected.issueSummary) && hasMinimalLocation
    merged = {
      status: ready ? 'ready_for_review' : 'needs_info',
      nextQuestion: geminiTurn.nextQuestion,
      targetSlot: ready ? undefined : geminiTurn.targetSlot,
      collected,
      missingSlots: ready ? [] : geminiTurn.targetSlot ? [geminiTurn.targetSlot] : [],
      emergencyDetected,
      emergencySignals: Array.from(new Set([...hardSignals, ...(geminiTurn.emergencySignals ?? [])])),
    }
  } else {
    // Graceful emergency fallback only when Gemini project returns 403/network failure
    merged = processVoiceIntakeLocally({
      utterance: input.utterance,
      previous: input.collected,
      lastAskedSlot: input.lastAskedSlot,
    })
  }

  if (merged.status !== 'ready_for_review') {
    return { ...merged, engine }
  }

  const normalizedBuilding = normalizeFallbackBuilding(merged.collected.building, merged.collected.locationCombined)
  const finalLocation =
    merged.collected.locationCombined && merged.collected.locationCombined.includes(normalizedBuilding)
      ? merged.collected.locationCombined
      : [normalizedBuilding, merged.collected.exactSpot].filter(Boolean).join(' · ')

  const finalCollected: VoiceCollectedFields = {
    ...merged.collected,
    building: normalizedBuilding,
    locationCombined: finalLocation,
  }

  const structuredDescription = buildVoiceStructuredDescription(finalCollected, [
    ...input.history,
    { speaker: 'student', text: input.utterance },
  ])

  const analysis = await analyzeComplaintFull({
    title: finalCollected.title || finalCollected.issueSummary || 'Campus maintenance issue',
    location: finalCollected.locationCombined || normalizedBuilding,
    details: structuredDescription,
    isEmergency: merged.emergencyDetected,
    languageHint:
      input.languageHint ?? (finalCollected.language === 'English' ? 'en-IN' : 'hi-IN'),
  })

  if (finalCollected.affectedArea && (!analysis.affectedArea || !analysis.affectedArea.includes(finalCollected.affectedArea))) {
    analysis.affectedArea = `${finalCollected.locationCombined} · ${finalCollected.affectedArea}`
  }

  return {
    ...merged,
    collected: finalCollected,
    analysis,
    engine,
  }
}

/** Audio clip fallback transcription when browser SpeechRecognition fails with network */
export async function transcribeAudioClip(audioBase64: string, mimeType: string): Promise<{ ok: boolean; transcript?: string; error?: string }> {
  const ai = getGeminiClient()
  if (!ai) {
    return { ok: false, error: 'GEMINI_API_KEY not configured for audio clip transcription.' }
  }
  const models = Array.from(new Set([DEFAULT_MODEL, 'gemini-2.5-flash']))
  let lastError = 'Server audio transcription unavailable.'
  for (const model of models) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: 'Transcribe the caller speech accurately (supports English, Hindi, and Hinglish). Output ONLY the plain verbatim spoken transcript without quotes or commentary.',
              },
              {
                inlineData: {
                  mimeType: mimeType || 'audio/webm',
                  data: audioBase64,
                },
              },
            ],
          },
        ],
      })
      const transcript = res.text?.trim()
      if (transcript) return { ok: true, transcript }
    } catch (err) {
      lastError = err instanceof Error ? err.message : lastError
    }
  }
  return { ok: false, error: lastError }
}
