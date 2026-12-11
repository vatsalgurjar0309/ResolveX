import { departmentDirectory } from '@/lib/resolver'
import { getSimilarComplaintContextFromSupabase } from '@/lib/supabase/db'
import {
  CAMPUS_SCENARIOS,
  UNKNOWN_COMPLAINT_OPENING,
  type CampusScenarioRule,
  type IntelligencePriorityLabel,
} from '@/lib/intelligence/knowledge-base'
import {
  campusBuildings,
  type AdminInsights,
  type Complaint,
  type DepartmentName,
  type Priority,
  type ResolutionPlan,
  type TriageAnalysis,
} from '@/lib/types'
import { buildImageAssessmentReport } from '@/lib/intelligence/image-assessment'
export { buildImageAssessmentReport } from '@/lib/intelligence/image-assessment'

export interface VoiceTurn {
  speaker: 'student' | 'operator'
  text: string
}

export interface VoiceCollectedFields {
  title: string
  issueSummary: string
  rawDetails: string
  scenarioId: string | null
  category: string
  displayDepartment: string
  coreDepartment: DepartmentName
  building: string
  buildingHint: string
  exactSpot: string
  locationCombined: string
  severity: IntelligencePriorityLabel
  severityNote: string
  affectedArea: string
  affectedCount: number | null
  smokeVisible: boolean | null
  evacuationRequired: boolean | null
  startedWhen: string
  ambiguousBlockLetter?: string
  userResponses: string[]
  askedKeys: string[]
  language: TriageAnalysis['detectedLanguage']
}

export interface IntelligenceTicketAnalysis extends TriageAnalysis {
  similarReportsCount: number
  estimatedImpactStudents: number
  engine: 'resolvex-campus-intelligence-engine'
}

export interface IntelligenceDebugTrace {
  engineName: 'Resolvex Campus Intelligence Engine'
  matchedScenario: string
  userTranscript: string
  memorySnapshot: Partial<VoiceCollectedFields>
  parsedTicketData: Record<string, unknown>
}

export interface VoiceIntakeApiResponse {
  status: 'needs_info' | 'ready_for_review'
  nextQuestion: string
  collected: VoiceCollectedFields
  emergencyDetected: boolean
  emergencySignals: string[]
  analysis?: IntelligenceTicketAnalysis
  engine: 'resolvex-campus-intelligence-engine'
  debugTrace: IntelligenceDebugTrace
}

export interface StaffWorkRecommendation {
  recommendedTicketId: string
  headline: string
  rationale: string
  safetyRiskDetected: boolean
  estimatedImpactStudents: number
  suggestedOrder: string[]
  engine: 'resolvex-campus-intelligence-engine'
}

const BUILDING_ALIASES: { patterns: string[]; canonical: (typeof campusBuildings)[number]; hint?: string }[] = [
  {
    patterns: ['boys hostel a', 'hostel block a', 'hostel a', 'block a hostel', 'boys hostel', 'हॉस्टल ए'],
    canonical: 'Hostel Block A',
    hint: 'hostel',
  },
  {
    patterns: ['girls hostel b', 'hostel block b', 'hostel b', 'block b hostel', 'girls hostel', 'हॉस्टल बी'],
    canonical: 'Hostel Block B',
    hint: 'hostel',
  },
  {
    patterns: ['hostel block c', 'hostel c', 'block c hostel', 'हॉस्टल सी'],
    canonical: 'Hostel Block C',
    hint: 'hostel',
  },
  {
    patterns: ['hostel block d', 'hostel d', 'block d hostel', 'हॉस्टल डी'],
    canonical: 'Hostel Block D',
    hint: 'hostel',
  },
  { patterns: ['academic block a', 'academic a', 'acad a'], canonical: 'Academic Block A', hint: 'academic' },
  { patterns: ['academic block b', 'academic b', 'acad b'], canonical: 'Academic Block B', hint: 'academic' },
  {
    patterns: ['science block', 'science & lab', 'lab block', 'chemistry lab', 'physics lab', 'computer lab'],
    canonical: 'Science & Lab Block',
    hint: 'academic',
  },
  { patterns: ['central library', 'library', 'लाइब्रेरी'], canonical: 'Central Library', hint: 'academic' },
  { patterns: ['canteen', 'mess', 'cafeteria', 'dining', 'कैंटीन', 'मेस'], canonical: 'Canteen & Mess Hall' },
  { patterns: ['main gate', 'parking', 'front gate', 'gate', 'मेन गेट'], canonical: 'Main Gate & Parking' },
  {
    patterns: ['administrative wing', 'admin wing', 'admin block', 'admin office', 'principal office', 'registrar'],
    canonical: 'Administrative Wing',
  },
  { patterns: ['sports complex', 'sports ground', 'basketball court', 'gymnasium', 'gym'], canonical: 'Sports Complex' },
]

function matchesKeyword(haystack: string, keyword: string): boolean {
  if (/[\u0900-\u097F]/.test(keyword) || keyword.includes(' ')) {
    return haystack.includes(keyword.toLowerCase())
  }
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`\\b${escaped}\\b`, 'i').test(haystack)
}

function matchBestScenario(fullText: string): { scenario: CampusScenarioRule | null; matchedKeywords: string[] } {
  const lower = fullText.toLowerCase()
  let best: CampusScenarioRule | null = null
  let bestScore = 0
  let bestKeywords: string[] = []

  for (const scenario of CAMPUS_SCENARIOS) {
    const matched = scenario.keywords.filter((kw) => matchesKeyword(lower, kw))
    if (matched.length === 0) continue

    const phraseWeight = matched.reduce((acc, kw) => acc + (kw.includes(' ') ? 3 : 1.5), 0)
    const urgencyBoost = scenario.isEmergency ? 2 : scenario.dbPriority === 'high' ? 0.6 : 0
    // Sparks + switchboard electrical origin takes precedence over standalone smoke when both co-occur
    const originTieBreak =
      scenario.number === 1 && /\b(spark|sparks|sparking|switchboard|short circuit|wire)\b/i.test(lower) ? 1.5 : 0
    const score = phraseWeight + urgencyBoost + originTieBreak

    if (score > bestScore) {
      bestScore = score
      best = scenario
      bestKeywords = matched
    }
  }

  return { scenario: best, matchedKeywords: bestKeywords }
}

function detectLanguage(text: string, prev?: TriageAnalysis['detectedLanguage']): TriageAnalysis['detectedLanguage'] {
  const hasDevanagari = /[\u0900-\u097F]/.test(text)
  const hasLatin = /[a-zA-Z]/.test(text)
  const lower = text.toLowerCase()
  const hinglishTerms = [
    'ke', 'par', 'kaam', 'nahi', 'hai', 'raha', 'rahe', 'aur', 'mein', 'paani', 'pani',
    'bijli', 'chingari', 'badbu', 'kamra', 'subah', 'kal', 'abhi', 'haan', 'ho',
  ]
  const matches = hinglishTerms.filter((t) => new RegExp(`\\b${t}\\b`, 'i').test(lower)).length

  if (hasDevanagari && hasLatin) return 'Bilingual (Hindi + English)'
  if (hasDevanagari) return 'Hindi'
  if (matches >= 2 || /\b(kaam nahi|nahi chal|affect ho)\b/i.test(lower)) return 'Bilingual (Hindi + English)'
  if (prev && prev !== 'English' && lower.split(/\s+/).length <= 4) return prev
  return 'English'
}

function cleanPhrase(raw: string): string {
  return raw
    .replace(/^(it'?s|it is|at|on|near|in|outside|inside|the)\s+/i, '')
    .replace(/\s+/g, ' ')
    .replace(/[.,!?]+$/, '')
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase())
}

function extractLocation(
  utterance: string,
  prevBuilding: string,
  prevHint: string,
  prevSpot: string,
  wasLocationAsked: boolean,
  prevAmbiguousLetter?: string,
): { building: string; buildingHint: string; exactSpot: string; ambiguousBlockLetter: string } {
  const lower = utterance.toLowerCase()
  const isCorrection = /\b(actually|sorry|nahi|make it|change to|instead|correction)\b/i.test(lower) || /\bno,\s*/i.test(lower)
  const turnHint =
    lower.includes('hostel') || lower.includes('हॉस्टल')
      ? 'hostel'
      : lower.includes('lecture') || lower.includes('class') || lower.includes('academic')
        ? 'academic'
        : ''
  let buildingHint = turnHint || prevHint

  let building = prevBuilding
  let matchedExplicitBuilding = false
  let ambiguousBlockLetter = prevAmbiguousLetter || ''

  for (const exact of campusBuildings) {
    if (lower.includes(exact.toLowerCase())) {
      building = exact
      matchedExplicitBuilding = true
      ambiguousBlockLetter = ''
      break
    }
  }
  if (!matchedExplicitBuilding) {
    for (const alias of BUILDING_ALIASES) {
      if (alias.patterns.some((p) => lower.includes(p))) {
        building = alias.canonical
        if (alias.hint) buildingHint = alias.hint
        matchedExplicitBuilding = true
        ambiguousBlockLetter = ''
        break
      }
    }
  }

  // Handle concise block replies like "Block B" or "B block"
  if (!matchedExplicitBuilding && (!building || isCorrection)) {
    const blk = lower.match(/\bblock\s*([a-d])\b|\b([a-d])\s*block\b/i)
    if (blk) {
      const letter = (blk[1] || blk[2]).toUpperCase()
      if (buildingHint === 'hostel' || letter === 'C' || letter === 'D') {
        building = `Hostel Block ${letter}`
        buildingHint = 'hostel'
        ambiguousBlockLetter = ''
      } else if (buildingHint === 'academic') {
        building = `Academic Block ${letter}`
        buildingHint = 'academic'
        ambiguousBlockLetter = ''
      } else {
        // Block A or Block B without academic/hostel context -> ask to clarify
        building = ''
        ambiguousBlockLetter = letter
      }
    } else if (prevAmbiguousLetter && turnHint) {
      building = `${turnHint === 'hostel' ? 'Hostel' : 'Academic'} Block ${prevAmbiguousLetter}`
      ambiguousBlockLetter = ''
    } else if (wasLocationAsked) {
      const single = lower.trim().match(/^(?:block\s*)?([a-d])$/i)
      if (single) {
        const letter = single[1].toUpperCase()
        if (buildingHint === 'hostel' || letter === 'C' || letter === 'D') {
          building = `Hostel Block ${letter}`
          ambiguousBlockLetter = ''
        } else if (buildingHint === 'academic') {
          building = `Academic Block ${letter}`
          ambiguousBlockLetter = ''
        } else {
          building = ''
          ambiguousBlockLetter = letter
        }
      }
    }
  }

  // Lecture hall / classroom automatic zone
  if (!building && !ambiguousBlockLetter && /\b(?:lecture hall|lh|seminar hall|classroom|class room)\s*[a-z0-9-]+\b/i.test(lower)) {
    building = 'Academic Block A'
    buildingHint = 'academic'
  }

  // Extract specific spot (floor, room, tank, switchboard, wing, gate, etc.)
  const spotPatterns = [
    /\b(?:lecture hall|lh|seminar hall|auditorium)\s*[-#]?\s*[a-z0-9]+\b/i,
    /\b(?:ground|first|second|third|fourth|top|\d+(?:st|nd|rd|th)?)\s*floor\b|\bfloor\s*\d+\b/i,
    /\b(?:room|rm|classroom|lab|wing|kamra|रूम|कमरा)\s*(?:no\.?\s*)?[a-z0-9-]+\b/i,
    /\b(?:water tank|overhead tank|switchboard|washroom|restroom|bathroom|toilet|corridor|staircase|stairs|parking zone|gate|desk|podium)\b/i,
  ]

  let exactSpot = prevSpot
  const newSpots: string[] = []
  for (const pat of spotPatterns) {
    const m = utterance.match(pat)
    if (m) {
      const cleaned = cleanPhrase(m[0])
      if (
        cleaned.length >= 3 &&
        !/^(?:hostel|academic)\s+block\s+[a-d]$/i.test(cleaned) &&
        !newSpots.some((s) => s.toLowerCase().includes(cleaned.toLowerCase()))
      ) {
        newSpots.push(cleaned)
      }
    }
  }

  if (newSpots.length === 0 && wasLocationAsked && !prevAmbiguousLetter) {
    const trimmed = cleanPhrase(utterance)
    if (
      trimmed.length >= 3 &&
      !/^(?:hostel|academic)?\s*block\s*[a-d]$/i.test(trimmed) &&
      !/^(yes|no|yeah|nope|ok|haan|nahi|academic|hostel)$/i.test(trimmed)
    ) {
      newSpots.push(trimmed)
    }
  }

  if (isCorrection && newSpots.length > 0) {
    exactSpot = newSpots.join(' · ')
  } else {
    for (const spot of newSpots) {
      if (!exactSpot) {
        exactSpot = spot
      } else if (!exactSpot.toLowerCase().includes(spot.toLowerCase()) && !spot.toLowerCase().includes(exactSpot.toLowerCase())) {
        exactSpot = `${exactSpot} · ${spot}`
      }
    }
  }

  return { building, buildingHint, exactSpot, ambiguousBlockLetter }
}

function extractAffectedCount(text: string): number | null {
  const numMatch = text.match(/\b(\d{1,3})\s*(?:students|people|users|rooms|log|bachche|छात्र)\b/i)
  if (numMatch) return Math.min(500, Math.max(1, Number(numMatch[1])))
  const lower = text.toLowerCase()
  if (/\b(hundred|100)\b/.test(lower)) return 100
  if (/\b(fifty|50)\b/.test(lower)) return 50
  if (/\b(thirty|30)\b/.test(lower)) return 30
  if (/\b(twenty|20)\b/.test(lower)) return 20
  return null
}

function parseSmokeVisible(text: string, prev: boolean | null, wasSmokeAsked: boolean): boolean | null {
  const lower = text.toLowerCase()
  if (/\b(?:no smoke|not visible|no fire)\b/i.test(lower)) return false
  if (/\b(?:smoke is visible|smoke coming|smoke visible|yes smoke|dhua|धुआं)\b/i.test(lower)) return true
  if (wasSmokeAsked) {
    if (/^(yes|yeah|haan|ha|ji|हाँ)/i.test(lower)) return true
    if (/^(no|nope|nahi|नहीं)/i.test(lower)) return false
  }
  return prev
}

function parseEvacuationRequired(text: string, prev: boolean | null, wasEvacAsked: boolean): boolean | null {
  const lower = text.toLowerCase()
  if (/\b(?:evacuation required|evacuate|yes evacuate|need evacuation)\b/i.test(lower)) return true
  if (/\b(?:no evacuation|not required|under control|contained)\b/i.test(lower)) return false
  if (wasEvacAsked) {
    if (/^(yes|yeah|haan|ha|ji|हाँ)/i.test(lower)) return true
    if (/^(no|nope|nahi|नहीं)/i.test(lower)) return false
  }
  return prev
}

function parseSeverityNote(text: string, prevNote: string, wasSeverityAsked: boolean): string {
  const lower = text.toLowerCase()
  if (/\b(urgent|critical|emergency|severe|dangerous|bad|high|affecting class|class is|affect ho|slippery|unusable|discolored)\b/i.test(lower)) {
    return cleanPhrase(text)
  }
  if (wasSeverityAsked && text.trim().length >= 2) {
    return cleanPhrase(text)
  }
  return prevNote
}

function summarizeIssue(text: string, scenario: CampusScenarioRule | null): string {
  const trimmed = text
    .replace(/^(hi|hello|hey|please|help|there is a|there is|there's a|there's)\s+/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/[.!?]+$/, '')
    .trim()
  if (trimmed.length >= 6) {
    return (trimmed.charAt(0).toUpperCase() + trimmed.slice(1)).slice(0, 110)
  }
  return scenario ? scenario.title : 'General Campus Support Request'
}

function inferUnknownDepartment(text: string): {
  displayDepartment: string
  coreDepartment: DepartmentName
  category: string
  recommendedAction: string
} {
  const lower = text.toLowerCase()
  if (/\b(fan|ceiling fan|pankha|bulb|tube light|switch|power)\b/.test(lower)) {
    return {
      displayDepartment: 'Electrical',
      coreDepartment: 'Electrical',
      category: 'Electrical Fixture Fault',
      recommendedAction: 'Assign Electrical fixture technician to inspect wiring, regulator, or capacitor unit.',
    }
  }
  if (/\b(ac|air condition|cooler|elevator|lift|door|lock|window|hostel room)\b/.test(lower)) {
    return {
      displayDepartment: 'Maintenance',
      coreDepartment: 'Hostel',
      category: 'Campus Facility Maintenance',
      recommendedAction: 'Dispatch Maintenance technician for on-site inspection and hardware repair.',
    }
  }
  if (/\b(bus|transport|fee|exam|id|admission|schedule|office|clerk|portal|canteen|mess)\b/.test(lower)) {
    return {
      displayDepartment: 'Campus Administration',
      coreDepartment: 'Administration',
      category: 'General Campus Support',
      recommendedAction: 'Assign Administrative Coordinator to review the request and coordinate follow-up action.',
    }
  }
  if (/\b(guard|gate|dog|animal|stray|dark|street|security)\b/.test(lower)) {
    return {
      displayDepartment: 'Campus Security & Operations',
      coreDepartment: 'Security',
      category: 'Campus Safety & General Support',
      recommendedAction: 'Alert Campus Security Desk to inspect the reported area and log patrol verification.',
    }
  }
  if (/\b(lab|computer|printer|software|screen|network|app)\b/.test(lower)) {
    return {
      displayDepartment: 'IT Services',
      coreDepartment: 'IT',
      category: 'General Technical Support',
      recommendedAction: 'Assign IT Services support specialist to troubleshoot hardware/network diagnostics.',
    }
  }
  return {
    displayDepartment: 'Campus Facilities & Operations',
    coreDepartment: 'Hostel',
    category: 'General Campus Support',
    recommendedAction: 'Assign Campus Facilities Coordinator for physical assessment and department routing.',
  }
}

function buildExecutiveSummary(params: {
  title: string
  category: string
  displayDepartment: string
  locationCombined: string
  priorityLabel: IntelligencePriorityLabel
  eta: string
  riskScore: number
  confidence: number
  affectedCount: number | null
  smokeVisible: boolean | null
  evacuationRequired: boolean | null
  severityNote: string
  similarSummary: string
}): string {
  const impactNotes: string[] = []
  if (params.affectedCount) impactNotes.push(`${params.affectedCount} students reported affected`)
  if (params.smokeVisible === true) impactNotes.push('visible smoke confirmed')
  if (params.evacuationRequired === true) impactNotes.push('evacuation coordination active')
  if (params.severityNote && impactNotes.length === 0) impactNotes.push(params.severityNote)

  const impactClause = impactNotes.length > 0 ? ` (${impactNotes.join('; ')})` : ''
  return `ResolveX Campus Intelligence Engine classified "${params.title}" under ${params.category} at ${params.locationCombined || 'campus premises'}${impactClause}. Assigned to ${params.displayDepartment} at ${params.priorityLabel} priority (Risk Score ${params.riskScore}/100, Confidence ${Math.round(params.confidence * 100)}%, ETA ${params.eta}). ${params.similarSummary}`
}

function buildTicketTitle(collected: VoiceCollectedFields, scenario: CampusScenarioRule | null): string {
  if (scenario && collected.locationCombined) {
    const core = scenario.title
    return `${core} · ${collected.locationCombined}`.slice(0, 120)
  }
  return (collected.issueSummary || 'Campus Support Ticket').slice(0, 120)
}

export async function processVoiceIntakeWithEngine(input: {
  utterance: string
  history: VoiceTurn[]
  collected?: Partial<VoiceCollectedFields>
  languageHint?: 'en-IN' | 'hi-IN'
}): Promise<VoiceIntakeApiResponse> {
  const cleanUtterance = input.utterance.trim()
  const prev = input.collected ?? {}
  const prevResponses = Array.isArray(prev.userResponses) ? prev.userResponses : []
  const userResponses = [...prevResponses, cleanUtterance]
  const combinedText = userResponses.join(' · ')
  const askedKeys = Array.isArray(prev.askedKeys) ? [...prev.askedKeys] : []
  const lastAsked = askedKeys[askedKeys.length - 1]

  const language = detectLanguage(cleanUtterance, prev.language)
  const { scenario, matchedKeywords } = matchBestScenario(combinedText)

  const loc = extractLocation(
    cleanUtterance,
    prev.building ?? '',
    prev.buildingHint ?? '',
    prev.exactSpot ?? '',
    lastAsked === 'location' || lastAsked === 'exact_spot' || lastAsked === 'lost_location' || lastAsked === 'water_scope' || lastAsked === 'clarify_block',
    prev.ambiguousBlockLetter,
  )

  const locationCombined = [loc.building, loc.exactSpot].filter(Boolean).join(' · ') || loc.building || loc.exactSpot
  const affectedCount = extractAffectedCount(combinedText) ?? prev.affectedCount ?? null
  const smokeVisible = parseSmokeVisible(cleanUtterance, prev.smokeVisible ?? null, lastAsked === 'smoke_visible')
  const evacuationRequired = parseEvacuationRequired(cleanUtterance, prev.evacuationRequired ?? null, lastAsked === 'evacuation_required')
  const severityNote = parseSeverityNote(cleanUtterance, prev.severityNote ?? '', lastAsked === 'severity_impact' || lastAsked === 'classroom_impact' || lastAsked === 'description_detail')

  const issueSummary =
    prev.issueSummary ||
    (userResponses.length === 1 ? summarizeIssue(cleanUtterance, scenario) : summarizeIssue(userResponses[0], scenario))

  const unknownInference = !scenario ? inferUnknownDepartment(combinedText) : null
  const category = scenario?.category ?? unknownInference!.category
  const displayDepartment = scenario?.displayDepartment ?? unknownInference!.displayDepartment
  const coreDepartment = scenario?.coreDepartment ?? unknownInference!.coreDepartment

  let priorityLabel: IntelligencePriorityLabel = scenario?.priorityLabel ?? 'Medium'
  let dbPriority: Priority = scenario?.dbPriority ?? 'medium'
  let eta = scenario?.eta ?? '24 Hours'
  let slaHours = scenario?.slaHours ?? 24

  if (smokeVisible === true || evacuationRequired === true) {
    dbPriority = 'critical'
    priorityLabel = scenario?.priorityLabel === 'Emergency' ? 'Emergency' : 'Critical'
  } else if (affectedCount && affectedCount >= 30 && dbPriority === 'medium') {
    dbPriority = 'high'
    priorityLabel = 'High'
  } else if (
    scenario?.number === 9 &&
    /\b(ongoing class|class disrupted|currently disrupted|exam|urgent)\b/i.test(combinedText)
  ) {
    dbPriority = 'high'
    priorityLabel = 'High'
    eta = '2–4 Hours'
    slaHours = 4
  }

  const affectedArea = affectedCount
    ? `${locationCombined || 'Campus zone'} (${affectedCount} students affected)`
    : locationCombined || 'Campus facilities'

  const nextCollected: VoiceCollectedFields = {
    title: '',
    issueSummary,
    rawDetails: combinedText,
    scenarioId: scenario?.id ?? null,
    category,
    displayDepartment,
    coreDepartment,
    building: loc.building,
    buildingHint: loc.buildingHint,
    exactSpot: loc.exactSpot,
    locationCombined,
    severity: priorityLabel,
    severityNote,
    affectedArea,
    affectedCount,
    smokeVisible,
    evacuationRequired,
    startedWhen: prev.startedWhen || (/\b(just now|this morning|yesterday|minutes?|hours?|abhi|subah)\b/i.test(cleanUtterance) ? cleanPhrase(cleanUtterance) : ''),
    ambiguousBlockLetter: loc.ambiguousBlockLetter || undefined,
    userResponses,
    askedKeys,
    language,
  }
  nextCollected.title = buildTicketTitle(nextCollected, scenario)

  // Determine next non-repeating contextual question (ONLY if genuinely needed!)
  let nextQuestionKey: string | null = null
  let nextQuestionText = ''

  const alreadyHasBuildingAndSpot = Boolean(nextCollected.building && nextCollected.exactSpot)
  const alreadyHasAnyLocation = Boolean(nextCollected.building || nextCollected.exactSpot)
  const responseCount = userResponses.length

  if (loc.ambiguousBlockLetter && !nextCollected.building && !askedKeys.includes('clarify_block')) {
    nextQuestionKey = 'clarify_block'
    nextQuestionText =
      language === 'Hindi' || language === 'Bilingual (Hindi + English)'
        ? `Kya aap Academic Block ${loc.ambiguousBlockLetter} ki baat kar rahe hain ya Hostel Block ${loc.ambiguousBlockLetter} ki?`
        : `I noted ${loc.exactSpot ? `${loc.exactSpot}, ` : ''}Block ${loc.ambiguousBlockLetter}. Did you mean Academic Block ${loc.ambiguousBlockLetter} or Hostel Block ${loc.ambiguousBlockLetter}?`
  } else if (scenario) {
    // 1. Check scenario-specific mandatory clarification ONLY if not already answered AND never asked before
    if (
      scenario.primaryQuestionKey === 'smoke_visible' &&
      smokeVisible === null &&
      !askedKeys.includes('smoke_visible')
    ) {
      nextQuestionKey = 'smoke_visible'
      nextQuestionText = alreadyHasAnyLocation
        ? `I've flagged an ${scenario.category} alert at ${locationCombined}. ${scenario.primaryQuestion}`
        : `I've flagged an ${scenario.category} alert. ${scenario.primaryQuestion}`
    } else if (
      scenario.primaryQuestionKey === 'evacuation_required' &&
      evacuationRequired === null &&
      !askedKeys.includes('evacuation_required')
    ) {
      nextQuestionKey = 'evacuation_required'
      nextQuestionText = alreadyHasAnyLocation
        ? `Fire emergency detected at ${locationCombined}. ${scenario.primaryQuestion}`
        : `Fire emergency detected. ${scenario.primaryQuestion}`
    } else if (!alreadyHasAnyLocation && !askedKeys.includes('location') && !askedKeys.includes(scenario.primaryQuestionKey ?? '')) {
      nextQuestionKey = scenario.primaryQuestionKey ?? 'location'
      nextQuestionText =
        scenario.primaryQuestion ||
        `I've categorized this as ${scenario.category} for ${scenario.displayDepartment}. Could you tell me which building or floor is affected?`
    } else if (
      scenario.number === 4 &&
      !alreadyHasBuildingAndSpot &&
      !askedKeys.includes('exact_spot') &&
      responseCount < 2
    ) {
      nextQuestionKey = 'exact_spot'
      nextQuestionText = `I've logged a High-priority Plumbing alert near ${loc.building || 'hostel'}. Which exact floor or room is affected, and is water flooding the corridor?`
    } else if (
      scenario.number === 14 &&
      !alreadyHasAnyLocation &&
      !askedKeys.includes('water_scope')
    ) {
      nextQuestionKey = 'water_scope'
      nextQuestionText = `I've flagged a High-priority Water Quality check for ${scenario.displayDepartment}. Which building or hostel block does this water tank serve?`
    }
  } else {
    // Unknown Complaint Engine (strict anti-repetition + exact required opener)
    if (!askedKeys.includes('unknown_initial') && (!alreadyHasAnyLocation || !severityNote) && responseCount === 1) {
      nextQuestionKey = 'unknown_initial'
      nextQuestionText = UNKNOWN_COMPLAINT_OPENING
    } else if (!alreadyHasAnyLocation && !askedKeys.includes('location') && responseCount < 3) {
      nextQuestionKey = 'location'
      nextQuestionText = 'Could you share which building, block, or area on campus this is happening in?'
    } else if (!severityNote && !askedKeys.includes('severity_impact') && responseCount < 3) {
      nextQuestionKey = 'severity_impact'
      nextQuestionText = 'How urgent is this issue right now, and is anyone’s safety or access affected?'
    }
  }

  // Never ask same question twice OR stall past 3 turns
  if (nextQuestionKey && !askedKeys.includes(nextQuestionKey) && responseCount < 4) {
    nextCollected.askedKeys = [...askedKeys, nextQuestionKey]
    const trace: IntelligenceDebugTrace = {
      engineName: 'Resolvex Campus Intelligence Engine',
      matchedScenario: scenario ? `#${scenario.number} ${scenario.title}` : 'General Campus Support',
      userTranscript: cleanUtterance,
      memorySnapshot: nextCollected,
      parsedTicketData: { status: 'needs_info', nextQuestion: nextQuestionText, askedKeys: nextCollected.askedKeys },
    }
    return {
      status: 'needs_info',
      nextQuestion: nextQuestionText,
      collected: nextCollected,
      emergencyDetected: Boolean(scenario?.isEmergency || smokeVisible === true || evacuationRequired === true),
      emergencySignals: matchedKeywords,
      engine: 'resolvex-campus-intelligence-engine',
      debugTrace: trace,
    }
  }

  // Finalize complete structured ticket + live Supabase similarity enrichment
  const finalBuilding = loc.building || (loc.exactSpot ? 'Academic Block A' : campusBuildings[0])
  const finalLocation = locationCombined || finalBuilding
  nextCollected.building = finalBuilding
  nextCollected.locationCombined = finalLocation

  const dbSimilar = await getSimilarComplaintContextFromSupabase({
    department: coreDepartment,
    building: finalBuilding,
  })

  const riskScore = Math.min(
    99,
    Math.max(
      18,
      (scenario?.baseRiskScore ?? 46) +
        (smokeVisible === true ? 4 : 0) +
        (affectedCount && affectedCount >= 30 ? 10 : 0),
    ),
  )
  const confidence = Math.min(0.99, (scenario?.baseConfidence ?? 0.87) + (alreadyHasAnyLocation ? 0.02 : 0))
  const isEmergency = Boolean(scenario?.isEmergency || smokeVisible === true || evacuationRequired === true)

  const escalationLevel =
    priorityLabel === 'Emergency'
      ? 'Immediate Emergency Escalation (Principal + Emergency Response Team)'
      : priorityLabel === 'Critical'
        ? 'Immediate Critical Escalation (Department Head + Safety Dispatch)'
        : priorityLabel === 'High'
          ? `Priority Escalation (${slaHours}h SLA · ${displayDepartment})`
          : priorityLabel === 'Medium'
            ? `Standard Escalation (${slaHours}h SLA · ${displayDepartment})`
            : `Scheduled Queue (${slaHours}h SLA · ${displayDepartment})`

  const executiveSummary = buildExecutiveSummary({
    title: nextCollected.title,
    category,
    displayDepartment,
    locationCombined: finalLocation,
    priorityLabel,
    eta,
    riskScore,
    confidence,
    affectedCount,
    smokeVisible,
    evacuationRequired,
    severityNote,
    similarSummary: dbSimilar.summary,
  })

  const recommendedAction =
    scenario?.recommendedAction ??
    unknownInference?.recommendedAction ??
    `Assign ${displayDepartment} specialist to inspect ${finalLocation} within ${eta}.`

  const ownerInfo = departmentDirectory[coreDepartment] ?? departmentDirectory.Administration
  const analysis: IntelligenceTicketAnalysis = {
    category,
    department: coreDepartment,
    displayDepartment,
    priority: dbPriority,
    priorityLabel,
    slaHours,
    estimatedResolutionText: eta,
    escalationLevel,
    summary: executiveSummary,
    executiveSummary,
    recommendedAction,
    reasoning: `${category} detected across caller report at ${finalLocation}; assigned to ${displayDepartment} (${ownerInfo.owner}) with ${priorityLabel} priority and ${eta} ETA.`,
    safetyRisk: Boolean(scenario?.safetyRisk || smokeVisible === true || evacuationRequired === true),
    isEmergency,
    emergencyKeywords: matchedKeywords,
    confidence,
    riskScore,
    affectedArea,
    similarReportsCount: dbSimilar.count,
    similarComplaintSummary: dbSimilar.summary,
    estimatedImpactStudents: affectedCount ?? (isEmergency ? 28 : dbPriority === 'high' ? 18 : 6),
    selfHelp: scenario?.selfHelp ?? [
      'Keep your complaint ID for live tracking across Staff & Student portals.',
    ],
    detectedLanguage: language,
    owner: ownerInfo.owner,
    engine: 'resolvex-campus-intelligence-engine',
  }

  const readyReply =
    language === 'Bilingual (Hindi + English)'
      ? `Understood. ResolveX Campus Intelligence Engine has analyzed your ${category} report at ${finalLocation} (${priorityLabel} priority, ETA ${eta}) and prepared your complaint draft for manual review.`
      : `Understood. I have prepared a ${priorityLabel}-priority ${category} complaint draft for ${displayDepartment} (ETA: ${eta}). Please review and submit manually below.`

  const trace: IntelligenceDebugTrace = {
    engineName: 'Resolvex Campus Intelligence Engine',
    matchedScenario: scenario ? `#${scenario.number} ${scenario.title}` : 'General Campus Support',
    userTranscript: cleanUtterance,
    memorySnapshot: nextCollected,
    parsedTicketData: { status: 'ready_for_review', collected: nextCollected, analysis },
  }

  return {
    status: 'ready_for_review',
    nextQuestion: readyReply,
    collected: nextCollected,
    emergencyDetected: isEmergency,
    emergencySignals: matchedKeywords,
    analysis,
    engine: 'resolvex-campus-intelligence-engine',
    debugTrace: trace,
  }
}

export async function analyzeComplaintOffline(input: {
  title: string
  location: string
  details?: string
  isEmergency?: boolean
  languageHint?: 'en-IN' | 'hi-IN'
  imageName?: string
  imageSizeBytes?: number
}): Promise<IntelligenceTicketAnalysis> {
  const combined = `${input.title} ${input.location} ${input.details ?? ''}`.trim()
  const turn = await processVoiceIntakeWithEngine({
    utterance: combined,
    history: [],
    collected: {
      issueSummary: input.title,
      building: extractLocation(input.location, '', '', '', true).building,
      exactSpot: extractLocation(input.location, '', '', '', true).exactSpot,
      locationCombined: input.location,
      smokeVisible: /\bsmoke\b/i.test(combined) ? true : false,
      evacuationRequired: /\bevacuat/i.test(combined) ? true : false,
      severityNote: input.details || input.title,
      askedKeys: ['location', 'exact_spot', 'severity_impact', 'unknown_initial'],
    },
    languageHint: input.languageHint,
  })

  if (turn.analysis) {
    if (input.isEmergency) {
      turn.analysis.priority = 'critical'
      if (turn.analysis.priorityLabel !== 'Emergency') {
        turn.analysis.priorityLabel = 'Critical'
      }
      turn.analysis.isEmergency = true
      turn.analysis.riskScore = Math.max(92, turn.analysis.riskScore ?? 95)
    }
    if (input.imageName) {
      turn.analysis.imageAssessment = buildImageAssessmentReport({
        imageName: input.imageName,
        fileSizeBytes: input.imageSizeBytes,
        title: input.title,
        location: input.location,
        details: input.details,
        analysis: turn.analysis,
      })
    }
    return turn.analysis
  }

  // Safeguard build if any field still missed
  const { scenario, matchedKeywords } = matchBestScenario(combined)
  const coreDept = scenario?.coreDepartment ?? 'Administration'
  const ownerInfo = departmentDirectory[coreDept]
  const fallbackAnalysis: IntelligenceTicketAnalysis = {
    category: scenario?.category ?? 'General Campus Support',
    department: coreDept,
    displayDepartment: scenario?.displayDepartment ?? 'Campus Administration',
    priority: input.isEmergency ? 'critical' : scenario?.dbPriority ?? 'medium',
    priorityLabel:
      scenario?.priorityLabel === 'Emergency'
        ? 'Emergency'
        : input.isEmergency
          ? 'Critical'
          : scenario?.priorityLabel ?? 'Medium',
    slaHours: scenario?.slaHours ?? 24,
    estimatedResolutionText: scenario?.eta ?? '24 Hours',
    escalationLevel: 'Priority Department Queue',
    summary: `${input.title} at ${input.location}.`,
    executiveSummary: `ResolveX Campus Intelligence Engine routed "${input.title}" at ${input.location} to ${scenario?.displayDepartment ?? 'Campus Administration'}.`,
    recommendedAction:
      scenario?.recommendedAction ??
      `Assign ${scenario?.displayDepartment ?? 'Campus Administration'} team to inspect ${input.location}.`,
    reasoning: `Routed via ResolveX Campus Intelligence Engine based on complaint context and location.`,
    safetyRisk: Boolean(input.isEmergency || scenario?.safetyRisk),
    isEmergency: Boolean(input.isEmergency || scenario?.isEmergency),
    emergencyKeywords: matchedKeywords,
    confidence: 0.93,
    riskScore: input.isEmergency ? 95 : scenario?.baseRiskScore ?? 48,
    affectedArea: input.location,
    similarReportsCount: 0,
    similarComplaintSummary: 'First reported issue of this pattern in active campus records.',
    estimatedImpactStudents: input.isEmergency ? 25 : 8,
    selfHelp: scenario?.selfHelp ?? ['Keep your ticket ID ready for campus support verification.'],
    detectedLanguage: detectLanguage(combined, input.languageHint === 'hi-IN' ? 'Hindi' : 'English'),
    owner: ownerInfo.owner,
    engine: 'resolvex-campus-intelligence-engine',
  }
  if (input.imageName) {
    fallbackAnalysis.imageAssessment = buildImageAssessmentReport({
      imageName: input.imageName,
      fileSizeBytes: input.imageSizeBytes,
      title: input.title,
      location: input.location,
      details: input.details,
      analysis: fallbackAnalysis,
    })
  }
  return fallbackAnalysis
}

export function generateStaffWorkPlanOffline(ticket: {
  id: string
  title: string
  location: string
  category: string
  department: DepartmentName
  priority: Priority
}): ResolutionPlan {
  const plansByDept: Record<DepartmentName, Omit<ResolutionPlan, 'studentUpdate'>> = {
    Electrical: {
      diagnosis: `Probable switchboard/breaker arcing, overloaded load terminal, or fixture driver fault at ${ticket.location}.`,
      safetyNote:
        ticket.priority === 'critical'
          ? 'CRITICAL SAFETY: Isolate main feeder MCB first and verify zero potential with insulated tester.'
          : 'Turn off local circuit breaker before opening switchboard/fan housing.',
      steps: [
        { title: 'Isolate power & secure zone', detail: `Disconnect sub-distribution circuit serving ${ticket.location}.` },
        { title: 'Inspect conductors & contacts', detail: 'Check for carbon arcing, loose neutral leads, or heat damage.' },
        { title: 'Replace unit & load test', detail: 'Install rated component, tighten lugs, and verify stable voltage.' },
      ],
      materials: ['Insulated multimeter', 'Rated MCB/switchgear spare', 'Safety caution tape'],
      estimatedHours: ticket.priority === 'critical' ? 1.5 : 3,
    },
    Plumbing: {
      diagnosis: `Pressurized supply leak, joint seal failure, or water quality/tank sanitation fault at ${ticket.location}.`,
      safetyNote: 'Isolate riser valve first and keep adjacent electrical sockets dry.',
      steps: [
        { title: 'Shut local zone valve', detail: `Close upstream supply line to ${ticket.location}.` },
        { title: 'Inspect piping / tank line', detail: 'Check gaskets, drain traps, or overhead tank chlorination level.' },
        { title: 'Seal, flush & pressure check', detail: 'Reseal fittings, flush line clean, and confirm dry floors.' },
      ],
      materials: ['Pipe sealant & gaskets', 'Water quality test strips', 'Wrench & valve kit'],
      estimatedHours: 3,
    },
    IT: {
      diagnosis: `Access point controller drop, VLAN congestion, or classroom AV link disruption at ${ticket.location}.`,
      safetyNote: 'Confirm UPS / PoE switch status before rebooting rack nodes.',
      steps: [
        { title: 'Run node & PoE health check', detail: `Verify switch uplink and AP telemetry for ${ticket.location}.` },
        { title: 'Inspect cabling & HDMI/projector unit', detail: 'Test patch port, projector lamp/input source, and SSID broadcast.' },
        { title: 'Validate throughput / display', detail: 'Verify live connectivity and student session readiness.' },
      ],
      materials: ['LAN tester', 'Spare patch cable / HDMI adapter', 'PoE spare AP'],
      estimatedHours: 2,
    },
    Hostel: {
      diagnosis: `Hostel living facility, housekeeping, or structural fixture maintenance request at ${ticket.location}.`,
      safetyNote: 'Coordinate with Floor Warden prior to room entry.',
      steps: [
        { title: 'On-site inspection with warden', detail: `Inspect fault at ${ticket.location} with student representative.` },
        { title: 'Complete repair / sanitation sweep', detail: 'Replace hardware, secure furniture, or sanitize area.' },
        { title: 'Resident verification sign-off', detail: 'Confirm issue solved and log closure update.' },
      ],
      materials: ['Maintenance toolkit', 'Replacement latches/hinges', 'Sanitation supplies'],
      estimatedHours: 4,
    },
    Security: {
      diagnosis: `Active life safety, surveillance blind spot, medical response, or perimeter incident at ${ticket.location}.`,
      safetyNote: 'Dispatch patrolling supervisor within 5 minutes and secure perimeter.',
      steps: [
        { title: 'Immediate field response', detail: `Deploy patrol unit / medical responder directly to ${ticket.location}.` },
        { title: 'Secure students & log CCTV', detail: 'Coordinate access control, fire safety, or first aid.' },
        { title: 'Clear hazard & report', detail: 'Log incident timeline and notify Administration.' },
      ],
      materials: ['VHF radio', 'First-aid / barricade kit', 'Incident log'],
      estimatedHours: 1,
    },
    Administration: {
      diagnosis: `Institutional documentation, academic affairs, library, fee reconciliation, or ID replacement request.`,
      safetyNote: 'Verify student enrollment ID and audit trail before issuing updates.',
      steps: [
        { title: 'Verify enrollment & records', detail: `Cross-check ticket ${ticket.id} in academic/finance register.` },
        { title: 'Issue resolution action', detail: 'Approve replacement ID card, reconcile fee entry, or update roster.' },
        { title: 'Notify student', detail: 'Send pickup/confirmation notice via CampusResolve.' },
      ],
      materials: ['Admin portal access', 'Verification register'],
      estimatedHours: 6,
    },
  }

  const base = plansByDept[ticket.department] ?? plansByDept.Administration
  return {
    ...base,
    studentUpdate: `Ticket ${ticket.id} (${ticket.location}) is prioritized with ${ticket.department}. Field technician inspection is scheduled within SLA.`,
  }
}

export function recommendStaffWorkOffline(openTickets: Complaint[]): StaffWorkRecommendation {
  if (openTickets.length === 0) {
    return {
      recommendedTicketId: '',
      headline: 'All active tickets are cleared.',
      rationale: 'No pending issues currently await dispatch.',
      safetyRiskDetected: false,
      estimatedImpactStudents: 0,
      suggestedOrder: [],
      engine: 'resolvex-campus-intelligence-engine',
    }
  }

  const rank: Record<Priority, number> = { critical: 0, high: 1, medium: 2, low: 3 }
  const prioritized = [...openTickets].sort((a, b) => {
    if (a.escalationTier !== b.escalationTier) return b.escalationTier - a.escalationTier
    if (a.isEmergency !== b.isEmergency) return a.isEmergency ? -1 : 1
    return rank[a.priority] - rank[b.priority]
  })
  const top = prioritized[0]

  return {
    recommendedTicketId: top.id,
    headline: `Issue ${top.id} should be dispatched first.`,
    rationale: top.safetyRisk
      ? `Safety risk identified in ${top.location}. ${top.aiReasoning}`
      : `${top.priority.toUpperCase()} priority in ${top.location} (${top.hoursElapsed}h / ${top.slaHours}h SLA).`,
    safetyRiskDetected: top.safetyRisk,
    estimatedImpactStudents: top.estimatedImpactStudents ?? (top.priority === 'critical' ? 28 : 14),
    suggestedOrder: prioritized.slice(0, 4).map((t) => t.id),
    engine: 'resolvex-campus-intelligence-engine',
  }
}

export function generateExecutiveBriefOffline(payload: {
  total: number
  active: number
  resolved: number
  emergencyCount: number
  escalatedCount: number
  departments: { name: string; open: number; avgHours: number; sla: number }[]
  topLocations: { location: string; count: number }[]
}): AdminInsights & { engine: 'resolvex-campus-intelligence-engine' } {
  if (payload.total === 0) {
    return {
      headline: 'ResolveX Campus Intelligence Engine is active with 0 open complaints across all 6 departments.',
      summaryBullets: [
        'All 6 campus operational departments (Electrical, Plumbing/Maintenance, IT, Hostel, Administration, Security) are online and ready for intake.',
        '0 critical safety incidents and 0 overdue SLA escalations active right now.',
        'Real-time complaint analytics, location heatmaps, and executive recommendations populate automatically upon student submissions.',
      ],
      recommendedPriority: 'System Standby — ready to receive live student voice and portal reports.',
      findings: [
        {
          title: 'Department SLA Baseline',
          detail: 'All 6 departments are operating at 100% SLA readiness with empty active queues.',
          severity: 'positive',
          department: 'All Departments',
        },
        {
          title: '24h / 48h / 72h Escalation Watch',
          detail: '0 overdue tickets in Tier 1, Tier 2, or Tier 3 escalation.',
          severity: 'positive',
          department: 'Administration',
        },
        {
          title: 'Campus Safety Status',
          detail: 'Emergency Response Team and Security Control report zero active hazards.',
          severity: 'positive',
          department: 'Security',
        },
      ],
      recommendations: [
        {
          action: 'Open Student Portal to report an issue or initiate a Talk To ResolveX voice complaint.',
          owner: 'Student / Intake Desk',
          impact: 'New tickets automatically trigger routing, Staff dispatch, and live Campus Analytics.',
        },
      ],
      engine: 'resolvex-campus-intelligence-engine',
    }
  }

  const lowestSlaDept = [...payload.departments].sort((a, b) => a.sla - b.sla)[0]
  const fastestDept = [...payload.departments].sort((a, b) => a.avgHours - b.avgHours)[0]
  const topHotspot = payload.topLocations[0]
  const avgSla =
    payload.departments.length > 0
      ? Math.round(payload.departments.reduce((s, d) => s + d.sla, 0) / payload.departments.length)
      : 100

  return {
    headline: `ResolveX Campus Intelligence reports ${Math.round((payload.resolved / Math.max(1, payload.total)) * 100)}% resolution across ${payload.total} complaint${payload.total === 1 ? '' : 's'} (${avgSla}% average SLA compliance).`,
    summaryBullets: [
      `${payload.emergencyCount} critical/emergency issue${payload.emergencyCount === 1 ? '' : 's'} prioritized for immediate dispatch.`,
      topHotspot
        ? `${topHotspot.location} accounts for the highest ticket density (${topHotspot.count} report${topHotspot.count === 1 ? '' : 's'}).`
        : 'Complaints are distributed across campus zones without single-building concentration.',
      fastestDept && payload.resolved > 0
        ? `Fastest turnaround achieved by ${fastestDept.name} averaging ${fastestDept.avgHours}h.`
        : 'Awaiting initial ticket closures to benchmark resolution turnaround velocity.',
      payload.escalatedCount === 0
        ? 'All open queues are within 24h–72h SLA thresholds.'
        : `${payload.escalatedCount} overdue issue${payload.escalatedCount === 1 ? '' : 's'} escalated for leadership review.`,
    ],
    recommendedPriority: topHotspot
      ? `Targeted ${lowestSlaDept?.name ?? 'Electrical'} review around ${topHotspot.location}.`
      : `Monitor ${lowestSlaDept?.name ?? 'Electrical'} active queue progress.`,
    findings: [
      {
        title: `${lowestSlaDept?.name ?? 'Electrical'} workload monitor`,
        detail: `${lowestSlaDept?.sla ?? 100}% SLA adherence across ${lowestSlaDept?.open ?? 0} active complaints (avg ${lowestSlaDept?.avgHours ?? 0}h).`,
        severity: (lowestSlaDept?.sla ?? 100) < 82 ? 'risk' : 'watch',
        department: lowestSlaDept?.name ?? 'Electrical',
      },
      {
        title: topHotspot ? `Hotspot activity at ${topHotspot.location}` : 'Campus zone distribution',
        detail: topHotspot
          ? `${topHotspot.count} logged incident${topHotspot.count === 1 ? '' : 's'} concentrated at this location.`
          : 'No hotspot concentration detected yet.',
        severity: 'watch',
        department: 'Hostel',
      },
      {
        title: `${fastestDept?.name ?? 'Security'} SLA benchmark`,
        detail: `${fastestDept?.sla ?? 100}% on-time SLA adherence.`,
        severity: 'positive',
        department: fastestDept?.name ?? 'Security',
      },
    ],
    recommendations: [
      {
        action: topHotspot
          ? `Schedule preventive maintenance inspection at ${topHotspot.location}.`
          : 'Maintain active SLA monitoring across open tickets.',
        owner: `Head · ${lowestSlaDept?.name ?? 'Electrical'}`,
        impact: 'Prevents recurring complaints and keeps Campus Health Score high.',
      },
      {
        action: 'Resolve escalated queue items before the 48h administration threshold.',
        owner: 'Administrative Officer',
        impact: 'Maintains Campus Health Score above 90/100.',
      },
    ],
    engine: 'resolvex-campus-intelligence-engine',
  }
}

export function computeEscalationTier(hoursElapsed: number, status: Complaint['status']): {
  tier: Complaint['escalationTier']
  escalatedTo?: string
} {
  if (status === 'resolved') return { tier: 0 }
  if (hoursElapsed >= 72) return { tier: 3, escalatedTo: 'Principal Office' }
  if (hoursElapsed >= 48) return { tier: 2, escalatedTo: 'Administrative Officer' }
  if (hoursElapsed >= 24) return { tier: 1, escalatedTo: 'Department Head' }
  return { tier: 0 }
}
