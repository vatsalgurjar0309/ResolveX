import { campusBuildings, type TriageAnalysis } from '@/lib/types'
import { analyzeComplaintLocally } from '@/lib/ai-engine'

export type DynamicVoiceSlot =
  | 'issue'
  | 'location'
  | 'smoke_or_fire'
  | 'confirm_emergency'
  | 'class_affected'
  | 'water_contamination'
  | 'affected_area'
  | 'injured_status'
  | 'when_started'
  | 'safety_risk'
  | 'severity_impact'

export type VoiceDomainTopic =
  | 'electrical_hazard'
  | 'medical_emergency'
  | 'fire_gas_hazard'
  | 'security_threat'
  | 'water_quality_tank'
  | 'plumbing_leak'
  | 'it_av_classroom'
  | 'it_network'
  | 'lost_item_id'
  | 'furniture_facility'
  | 'electrical_general'
  | 'administration_academic'
  | 'hostel_general'
  | 'custom_other'

export interface VoiceCollectedFields {
  title: string
  issueSummary: string
  rawDetails: string
  domainTopic: VoiceDomainTopic
  building: string
  buildingHint: string
  exactSpot: string
  locationCombined: string
  startedWhen: string
  severityNote: string
  safetyOrImpact: string
  affectedArea: string
  additionalNotes: string
  safetyConcern: boolean | null
  visibleSmokeOrFire: boolean | null
  confirmEmergency: boolean | null
  classAffected: boolean | null
  waterContaminated: boolean | null
  askedSlots: DynamicVoiceSlot[]
  turnNotes: Record<string, string>
  language: TriageAnalysis['detectedLanguage']
}

export interface VoiceTurn {
  speaker: 'student' | 'operator'
  text: string
}

export interface VoiceIntakeResult {
  status: 'needs_info' | 'ready_for_review'
  nextQuestion: string
  targetSlot?: DynamicVoiceSlot
  collected: VoiceCollectedFields
  missingSlots: DynamicVoiceSlot[]
  emergencyDetected: boolean
  emergencySignals: string[]
}

const EMERGENCY_TRIGGERS: { label: string; patterns: string[] }[] = [
  { label: 'Fire / Flame', patterns: ['fire', 'flame', 'burning', 'ablaze', 'aag', 'आग', 'जल'] },
  { label: 'Visible Smoke', patterns: ['smoke', 'fumes', 'dhua', 'धुआं'] },
  {
    label: 'Electrical Sparks / Shock',
    patterns: [
      'spark',
      'sparks',
      'sparking',
      'short circuit',
      'short-circuit',
      'electric shock',
      'shock',
      'electrocution',
      'live wire',
      'exposed wire',
      'burning wire',
      'burning smell',
      'switchboard',
      'chingari',
      'चिंगारी',
      'करंट',
    ],
  },
  {
    label: 'Security Threat',
    patterns: ['security threat', 'threat', 'intruder', 'assault', 'weapon', 'harassment', 'ragging', 'hamla', 'धमकी', 'हमला'],
  },
  {
    label: 'Medical Emergency',
    patterns: ['medical emergency', 'ambulance', 'fainted', 'unconscious', 'injured', 'bleeding', 'seizure', 'बेहोश', 'चोट', 'एम्बुलेंस'],
  },
  {
    label: 'Gas Leak / Entrapment',
    patterns: ['gas leak', 'lpg leak', 'stuck in lift', 'trapped', 'elevator stuck'],
  },
]

const BUILDING_ALIASES: { match: string[]; canonical: (typeof campusBuildings)[number] }[] = [
  { match: ['hostel block a', 'hostel a', 'block a hostel', 'bh-a', 'girls hostel a', 'boys hostel a'], canonical: 'Hostel Block A' },
  { match: ['hostel block b', 'hostel b', 'block b hostel', 'bh-b', 'girls hostel b', 'boys hostel b'], canonical: 'Hostel Block B' },
  { match: ['hostel block c', 'hostel c', 'block c hostel', 'bh-c', 'girls hostel c', 'boys hostel c'], canonical: 'Hostel Block C' },
  { match: ['hostel block d', 'hostel d', 'block d hostel', 'bh-d', 'girls hostel d', 'boys hostel d'], canonical: 'Hostel Block D' },
  { match: ['academic block a', 'academic a', 'acad a', 'a block'], canonical: 'Academic Block A' },
  { match: ['academic block b', 'academic b', 'acad b', 'b block'], canonical: 'Academic Block B' },
  { match: ['science & lab', 'science block', 'lab block', 'chemistry lab', 'physics lab', 'computer lab'], canonical: 'Science & Lab Block' },
  { match: ['central library', 'library', 'लाइब्रेरी'], canonical: 'Central Library' },
  { match: ['canteen', 'mess', 'dining', 'cafeteria', 'मेस', 'कैंटीन'], canonical: 'Canteen & Mess Hall' },
  { match: ['main gate', 'parking', 'front gate', 'entry gate', 'मेन गेट'], canonical: 'Main Gate & Parking' },
  { match: ['administrative wing', 'admin wing', 'admin block', 'admin office', 'principal office'], canonical: 'Administrative Wing' },
  { match: ['sports complex', 'sports ground', 'gym', 'basketball court', 'badminton'], canonical: 'Sports Complex' },
]

function detectLanguageMode(text: string, prev?: TriageAnalysis['detectedLanguage']): TriageAnalysis['detectedLanguage'] {
  const hasDevanagari = /[\u0900-\u097F]/.test(text)
  const hasLatin = /[a-zA-Z]/.test(text)
  const lower = text.toLowerCase()
  const hinglishCues = [
    'paani', 'pani', 'bijli', 'nahi', 'hai', 'haan', 'ha', 'kamra', 'manzil', 'chingari', 'subah', 'raat',
    'kal', 'abhi', 'khatra', 'chal raha', 'kharaab', 'madad', 'gir', 'bata', 'bahut', 'ho raha', 'mein',
  ]
  const hasHinglish = hinglishCues.some((c) => new RegExp(`\\b${c}\\b`, 'i').test(lower))

  if (hasDevanagari && hasLatin) return 'Bilingual (Hindi + English)'
  if (hasDevanagari) return 'Hindi'
  if (hasHinglish) return 'Bilingual (Hindi + English)'
  if (prev && prev !== 'English' && lower.split(/\s+/).length <= 4) return prev
  return 'English'
}

export function extractEmergencySignals(text: string): string[] {
  const lower = text.toLowerCase()
  const found: string[] = []
  for (const trig of EMERGENCY_TRIGGERS) {
    if (trig.patterns.some((p) => lower.includes(p))) {
      // Distinguish "switchboard" alone vs sparks/burning/shock
      if (trig.label === 'Electrical Sparks / Shock') {
        const severeElec = ['spark', 'shock', 'electrocution', 'short circuit', 'live wire', 'exposed wire', 'burning', 'chingari', 'करंट', 'चिंगारी']
        if (!severeElec.some((s) => lower.includes(s))) continue
      }
      found.push(trig.label)
    }
  }
  return found
}

export function detectDomainTopic(fullText: string, prevTopic?: VoiceDomainTopic): VoiceDomainTopic {
  const lower = fullText.toLowerCase()

  if (/\b(sparks?|sparking|short[- ]?circuit|electric shock|live wire|exposed wire)\b|चिंगारी|करंट/.test(lower)) {
    return 'electrical_hazard'
  }
  if (/\b(medical emergency|fainted|unconscious|injured|bleeding|ambulance|seizure)\b|बेहोश|चोट|एम्बुलेंस/.test(lower)) {
    return 'medical_emergency'
  }
  if (/\b(fire|flame|gas leak|lpg leak|trapped|stuck in lift)\b|आग/.test(lower)) {
    return 'fire_gas_hazard'
  }
  if (/\b(intruder|assault|weapon|ragging|harassment|security threat|threat)\b|धमकी|हमला/.test(lower)) {
    return 'security_threat'
  }
  if (/(foul smell|bad smell|odor|odour|stink|dirty water|contaminated|बदबू)/.test(lower) && /(water|tank|tap|supply|paani|pani|पानी|टंकी)/.test(lower)) {
    return 'water_quality_tank'
  }
  if (/(water tank|overhead tank|tank cleaning|foul smell|bad smell|stink|contaminated|dirty water)/.test(lower)) {
    return 'water_quality_tank'
  }
  if (/(leak|leaking|leakage|burst pipe|overflow|flooded|clogged drain|पानी|लीक)/.test(lower)) {
    return 'plumbing_leak'
  }
  if (/(projector|smartboard|hdmi|microphone|mic|speaker|podium|screen not showing|lecture hall)/.test(lower)) {
    return 'it_av_classroom'
  }
  if (/(wi-?fi|internet|network|router|lan|portal down|server down|outage|इंटरनेट|वाईफाई)/.test(lower)) {
    return 'it_network'
  }
  if (/(lost.*id|id card|lost.*card|missing.*card|misplaced|stolen)/.test(lower)) {
    return 'lost_item_id'
  }
  if (/(broken chair|broken desk|broken bench|table broken|door lock|hinge|window broken|furniture|almirah|bed)/.test(lower)) {
    return 'furniture_facility'
  }
  if (/(fan|light|bulb|switch|socket|power cut|blackout|ac |air conditioner|बिजली|पंखा)/.test(lower)) {
    return 'electrical_general'
  }
  if (/(exam|timetable|attendance|scholarship|fee|certificate|admin office|marksheet)/.test(lower)) {
    return 'administration_academic'
  }
  if (/(hostel|mess|warden|laundry|roommate|balcony)/.test(lower)) {
    return 'hostel_general'
  }

  return prevTopic ?? 'custom_other'
}

function cleanText(raw: string): string {
  return raw
    .replace(/^(it'?s|it is|at|on|in|outside|inside|near the|the)\s+/i, '')
    .replace(/\s+/g, ' ')
    .replace(/[.,!?]+$/, '')
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase())
}

function extractBuildingWithMemory(
  text: string,
  prevBuilding: string,
  buildingHint: string,
): { building: string; nextHint: string } {
  const lower = text.toLowerCase()
  const nextHint =
    buildingHint ||
    (lower.includes('hostel') || lower.includes('हॉस्टल')
      ? 'hostel'
      : lower.includes('academic') || lower.includes('lecture') || lower.includes('class')
        ? 'academic'
        : '')

  for (const exact of campusBuildings) {
    if (lower.includes(exact.toLowerCase())) {
      return { building: exact, nextHint }
    }
  }
  for (const item of BUILDING_ALIASES) {
    if (item.match.some((m) => lower.includes(m))) {
      return { building: item.canonical, nextHint }
    }
  }

  // Contextual block mention: e.g. student previously said "hostel water tank", now says "Block C" -> "Hostel Block C"
  const blockMatch = lower.match(/\bblock\s*([a-d])\b|\b([a-d])\s*block\b/i)
  if (blockMatch) {
    const letter = (blockMatch[1] || blockMatch[2]).toUpperCase()
    const effectiveHint =
      lower.includes('hostel') ? 'hostel' : lower.includes('academic') ? 'academic' : nextHint
    if (effectiveHint === 'hostel' || letter === 'C' || letter === 'D') {
      return { building: `Hostel Block ${letter}`, nextHint: 'hostel' }
    }
    return { building: `Academic Block ${letter}`, nextHint: 'academic' }
  }

  // Standalone single-letter response if operator asked for block/building
  const letterOnly = lower.match(/^(?:block\s*)?([a-d])$/i)
  if (letterOnly) {
    const letter = letterOnly[1].toUpperCase()
    if (nextHint === 'hostel' || letter === 'C' || letter === 'D') {
      return { building: `Hostel Block ${letter}`, nextHint: 'hostel' }
    }
    return { building: `Academic Block ${letter}`, nextHint: 'academic' }
  }

  // Named campus zone without explicit campusBuildings prefix
  if (/\b(?:lecture hall|lh|seminar hall|auditorium|classroom|class room)\s*[-#]?\s*[a-z0-9]+\b/i.test(lower)) {
    return { building: prevBuilding || 'Academic Block A', nextHint: 'academic' }
  }

  return { building: prevBuilding, nextHint }
}

function extractExactSpot(text: string, prevSpot: string, lastAskedSlot?: DynamicVoiceSlot): string {
  const candidates: string[] = []

  const patterns = [
    /\b(?:lecture hall|lh|seminar hall|auditorium)\s*[-#]?\s*[a-z0-9]+\b/i,
    /\b(?:ground|first|second|third|fourth|top|\d+(?:st|nd|rd|th)?)\s*floor\b|\bfloor\s*\d+\b/i,
    /\b(?:room|rm|classroom|lab|wing|kamra|रूम|कमरा)\s*(?:no\.?\s*)?[a-z0-9-]+\b/i,
    /\b(?:water tank|overhead tank|rooftop tank|switchboard|main switch|mcb|washroom|bathroom|restroom|toilet|corridor|staircase|stairs|lobby|balcony|entrance|counter|desk|reading zone)\b/i,
    /\b(?:near|outside|inside|beside|opposite|behind)\s+(?:the\s+)?[a-z0-9\s-]{3,30}/i,
  ]

  for (const pat of patterns) {
    const m = text.match(pat)
    if (m) {
      const cleaned = cleanText(m[0])
      if (
        cleaned.length >= 3 &&
        !/^(hostel|academic)\s+block\s+[a-d]$/i.test(cleaned) &&
        !candidates.some((c) => c.toLowerCase().includes(cleaned.toLowerCase()))
      ) {
        candidates.push(cleaned)
      }
    }
  }

  if (candidates.length === 0 && lastAskedSlot === 'location') {
    const cleaned = cleanText(text)
    if (
      cleaned.length >= 2 &&
      !/^(yes|no|yeah|nope|ok|okay|haan|nahi|हाँ|नहीं)$/i.test(cleaned) &&
      !/^(?:hostel\s+|academic\s+)?block\s*[a-d]$/i.test(cleaned) &&
      !/^[a-d]$/i.test(cleaned)
    ) {
      candidates.push(cleaned)
    }
  }

  let merged = prevSpot
  for (const c of candidates) {
    const cleanLower = c.toLowerCase()
    const mergedLower = merged.toLowerCase()
    if (!merged) {
      merged = c
    } else if (!mergedLower.includes(cleanLower) && !cleanLower.includes(mergedLower)) {
      merged = `${merged} · ${c}`
    } else if (cleanLower.includes(mergedLower) && cleanLower.length > mergedLower.length) {
      merged = c
    }
  }
  return merged
}

function extractStartedWhen(text: string, prevWhen: string, lastAskedSlot?: DynamicVoiceSlot): string {
  const match = text.match(
    /\b(?:this morning|since (?:morning|yesterday|last night|today|[a-z0-9\s]{2,20})|yesterday|last night|tonight|today|this afternoon|this evening|just now|right now|a few minutes ago|before class|\d+\s*(?:min|mins|minute|minutes|hr|hrs|hour|hours|day|days|week|weeks)\s*(?:ago)?|an hour ago|subah(?: se)?|kal(?: raat| se)?|abhi|raat(?: se)?|sham(?: se)?)\b/i,
  )
  if (match) return cleanText(match[0])
  if (/सुबह|कल|रात|शाम|अभी|घंटे/.test(text)) return cleanText(text)

  if (lastAskedSlot === 'when_started') {
    const cleaned = cleanText(text)
    if (cleaned.length >= 2 && !/^(yes|no|yeah|nope|haan|nahi|हाँ|नहीं)$/i.test(cleaned)) {
      return cleaned
    }
  }
  return prevWhen
}

function parseYesNo(text: string): boolean | null {
  const lower = text.toLowerCase().trim()
  if (/^(no|nope|nah|none|nothing|not really|not yet|nahi|nhi|नहीं)\b/i.test(lower)) return false
  if (/\b(no smoke|no fire|not affected|no injury|normal)\b/i.test(lower)) return false
  if (/^(yes|yeah|yep|yup|true|definitely|haan|ha|ji|bilkul|हाँ|जी)\b/i.test(lower)) return true
  if (/\b(yes|smoke|fire|affected|happening right now|ongoing class|class is|discolored|smelling|slippery|dangerous|blocked)\b/i.test(lower)) {
    return true
  }
  return null
}

function summarizeCoreTopic(firstText: string): string {
  const cleaned = firstText
    .replace(/^(hi|hello|hey|resolvex|please|help|there is a|there is|there's a|there's|i want to report|mere|humare)\s+/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/[.!?]+$/, '')
    .trim()
  if (cleaned.length < 4) return ''
  return (cleaned.charAt(0).toUpperCase() + cleaned.slice(1)).slice(0, 100)
}

function buildSynthesizedTitle(collected: VoiceCollectedFields): string {
  const core = collected.issueSummary || 'Campus Issue Report'
  const lowerCore = core.toLowerCase()
  const spotAlreadyInCore = Boolean(collected.exactSpot && lowerCore.includes(collected.exactSpot.toLowerCase()))
  const buildingAlreadyInCore = Boolean(collected.building && lowerCore.includes(collected.building.toLowerCase()))

  if (spotAlreadyInCore || buildingAlreadyInCore) {
    if (collected.building && !buildingAlreadyInCore && !['Academic Block A'].includes(collected.building)) {
      return `${core} · ${collected.building}`.slice(0, 115)
    }
    return core.slice(0, 115)
  }
  if (collected.building && !buildingAlreadyInCore) {
    const firstSpot = collected.exactSpot?.split('·')[0]?.trim()
    const locSuffix = firstSpot ? `${collected.building} (${firstSpot})` : collected.building
    return `${core} · ${locSuffix}`.slice(0, 115)
  }
  if (collected.exactSpot) {
    return `${core} · ${collected.exactSpot.split('·')[0].trim()}`.slice(0, 115)
  }
  return core.slice(0, 115)
}

function getRelevantMissingSlots(collected: VoiceCollectedFields, topic: VoiceDomainTopic): DynamicVoiceSlot[] {
  const missing: DynamicVoiceSlot[] = []
  if (!collected.issueSummary) {
    missing.push('issue')
    return missing
  }

  const hasBuilding = Boolean(collected.building)
  const hasSpecificSpot = Boolean(collected.exactSpot)

  switch (topic) {
    case 'electrical_hazard': {
      // Critical hazard: confirm smoke/fire and emergency dispatch confirmation
      if (collected.visibleSmokeOrFire === null) missing.push('smoke_or_fire')
      if (!hasBuilding && !hasSpecificSpot) missing.push('location')
      if (collected.confirmEmergency === null) missing.push('confirm_emergency')
      break
    }
    case 'fire_gas_hazard': {
      if (!hasBuilding && !hasSpecificSpot) missing.push('location')
      if (collected.visibleSmokeOrFire === null && !collected.safetyOrImpact) missing.push('smoke_or_fire')
      if (collected.confirmEmergency === null) missing.push('confirm_emergency')
      break
    }
    case 'medical_emergency': {
      if (!hasBuilding && !hasSpecificSpot) missing.push('location')
      if (!collected.severityNote && !collected.turnNotes['injured_status']) missing.push('injured_status')
      break
    }
    case 'security_threat': {
      if (!hasBuilding && !hasSpecificSpot) missing.push('location')
      if (collected.safetyConcern === null) missing.push('safety_risk')
      break
    }
    case 'water_quality_tank': {
      if (!hasBuilding) missing.push('location')
      if (collected.waterContaminated === null) missing.push('water_contamination')
      break
    }
    case 'plumbing_leak': {
      if (!hasBuilding || !hasSpecificSpot) missing.push('location')
      if (!collected.startedWhen) missing.push('when_started')
      if (collected.safetyConcern === null) missing.push('safety_risk')
      break
    }
    case 'it_av_classroom': {
      if (!hasBuilding && !hasSpecificSpot) missing.push('location')
      if (!collected.startedWhen) missing.push('when_started')
      if (collected.classAffected === null) missing.push('class_affected')
      break
    }
    case 'it_network': {
      if (!hasBuilding || !hasSpecificSpot) missing.push('location')
      if (!collected.affectedArea) missing.push('affected_area')
      break
    }
    case 'lost_item_id': {
      if (!hasBuilding && !hasSpecificSpot) missing.push('location')
      if (!collected.startedWhen) missing.push('when_started')
      break
    }
    case 'furniture_facility': {
      if (!hasBuilding || !hasSpecificSpot) missing.push('location')
      if (collected.safetyConcern === null) missing.push('safety_risk')
      break
    }
    default: {
      // Any general or completely novel custom complaint: ask ONLY location (if missing) + contextual impact/severity!
      if (!hasBuilding && !hasSpecificSpot) missing.push('location')
      if (!collected.severityNote && !collected.affectedArea && collected.safetyConcern === null) {
        missing.push('severity_impact')
      }
      break
    }
  }

  // Prevent infinite questioning if user has already answered >= 2 follow-ups beyond initial report
  const askedCount = collected.askedSlots.filter((s) => s !== 'issue').length
  if (askedCount >= 3 && hasBuilding) {
    return []
  }

  return missing
}

function buildAdaptiveQuestion(
  slot: DynamicVoiceSlot | 'complete',
  topic: VoiceDomainTopic,
  collected: VoiceCollectedFields,
  emergencyDetected: boolean,
): string {
  const isHindi = collected.language === 'Hindi'
  const isHinglish = collected.language === 'Bilingual (Hindi + English)'

  if (slot === 'complete') {
    if (emergencyDetected) {
      if (isHindi) return 'आपातकालीन टिकट समीक्षा के लिए तैयार है। कृपया विवरण जांचें और सबमिट करें।'
      if (isHinglish) return 'Critical emergency ticket review ke liye ready hai. Check karke submit karein.'
      return 'Emergency ticket is ready for your review. Please verify and confirm dispatch.'
    }
    if (isHindi) return 'समझ गया। शिकायत टिकट बनाने के लिए पर्याप्त जानकारी मिल गई है।'
    if (isHinglish) return 'Samajh gaya. Ticket create karne ke liye saari details mil gayi hain.'
    return 'Understood. I have enough information to create a ticket.'
  }

  if (slot === 'issue') {
    if (isHindi) return 'मैं सुन रहा हूँ। कृपया बताएं कैंपस में क्या समस्या हुई है?'
    if (isHinglish) return 'Main sun raha hoon. Bataiye campus mein kya samasya hai?'
    return "I'm listening. Tell me what issue happened on campus."
  }

  if (slot === 'smoke_or_fire') {
    return 'This appears to be an electrical safety issue. Is smoke or fire visible?'
  }

  if (slot === 'confirm_emergency') {
    return 'This issue has been classified as Critical. Would you like me to generate an emergency complaint?'
  }

  if (slot === 'injured_status') {
    if (isHindi) return 'क्या व्यक्ति होश में है और क्या तुरंत एम्बुलेंस या स्ट्रेचर की जरूरत है?'
    if (isHinglish) return 'Kya person conscious hai aur gate par immediate ambulance chahiye?'
    return 'Is the person conscious and breathing normally, or do you need an ambulance dispatched right away?'
  }

  if (slot === 'location') {
    if (topic === 'water_quality_tank' && !collected.building) {
      if (isHindi) return 'यह पानी की टंकी किस हॉस्टल ब्लॉक या हिस्से को सप्लाई करती है?'
      if (isHinglish) return 'Yeh water tank kaunse hostel block ya wing ko serve karta hai?'
      return 'Got it — which hostel block or wing is this water tank serving?'
    }
    if (topic === 'lost_item_id') {
      return isHinglish
        ? 'Aapne ID card last time campus mein kahan dekha ya use kiya tha?'
        : 'Where on campus do you think you last used or misplaced it?'
    }
    if (collected.building && !collected.exactSpot) {
      if (topic === 'it_network') {
        return 'I can help with that. Which floor is affected?'
      }
      if (isHindi) return `${collected.building} में ठीक किस फ्लोर, कमरे या जगह की बात हो रही है?`
      if (isHinglish) return `${collected.building} mein exact kaunsa floor, room ya spot hai?`
      return `I can help with that. Which floor or room in ${collected.building} is affected?`
    }
    if (isHindi) return 'यह किस बिल्डिंग, ब्लॉक या कमरे में हो रहा है?'
    if (isHinglish) return 'Yeh campus ki kaunsi building, block ya room mein ho raha hai?'
    return emergencyDetected
      ? 'Which exact building and room or floor is this hazard happening in right now?'
      : 'Where on campus is this located — which building, block, or room?'
  }

  if (slot === 'water_contamination') {
    if (isHindi) return 'क्या नल का पानी गंदा आ रहा है या पीने व इस्तेमाल करने योग्य नहीं है?'
    if (isHinglish) return 'Kya water supply discolored hai ya drinking aur washroom use affect ho raha hai?'
    return 'Is the water discolored or unusable for drinking and washroom supply right now?'
  }

  if (slot === 'class_affected') {
    if (isHindi) return 'क्या इसकी वजह से अभी चल रही क्लास या लेक्चर प्रभावित हो रहा है?'
    if (isHinglish) return 'Kya abhi koi class ya lecture affect ho raha hai?'
    return 'Is a class or session currently affected?'
  }

  if (slot === 'affected_area') {
    if (topic === 'it_network') {
      return isHinglish
        ? 'Approximately kitne students is Wi-Fi outage se affect ho rahe hain?'
        : 'Approximately how many students are affected?'
    }
    if (isHindi) return 'यह समस्या लगभग कितने छात्रों या कमरों को प्रभावित कर रही है?'
    if (isHinglish) return 'Kya yeh issue sirf ek device mein hai ya poore hall ya floor ko affect kar raha hai?'
    return 'Approximately how many students or rooms are affected?'
  }

  if (slot === 'when_started') {
    if (topic === 'lost_item_id') {
      return 'Roughly what time today or which day did you notice it missing?'
    }
    if (isHindi) return 'यह समस्या कब शुरू हुई थी?'
    if (isHinglish) return 'Yeh problem kab start hui thi?'
    return topic === 'it_av_classroom' ? 'When did this begin?' : 'When did this issue start?'
  }

  if (slot === 'safety_risk') {
    if (topic === 'plumbing_leak') {
      return isHinglish
        ? 'Kya is leakage se floor slippery hai ya students ki movement affect ho rahi hai?'
        : 'Is the leak causing safety concerns or affecting student movement?'
    }
    if (topic === 'furniture_facility') {
      return 'Are there sharp edges or a collapse hazard that could injure someone?'
    }
    return 'Is anyone at immediate physical risk or is access blocked?'
  }

  // severity_impact (adaptive custom complaint slot)
  if (isHindi) return 'यह स्थिति अभी कितनी गंभीर है और इससे कौन सा क्षेत्र या छात्र प्रभावित हो रहे हैं?'
  if (isHinglish) return 'Yeh issue abhi kitna urgent hai aur kaunsa area ya kitne log affect ho rahe hain?'
  return `Understood. How severe is this right now, and who or which area is being affected?`
}

export function processVoiceIntakeLocally({
  utterance,
  previous,
  lastAskedSlot,
}: {
  utterance: string
  previous?: Partial<VoiceCollectedFields>
  lastAskedSlot?: DynamicVoiceSlot
}): VoiceIntakeResult {
  const cleanUtterance = utterance.trim()
  const mergedRawDetails = [previous?.rawDetails, cleanUtterance].filter(Boolean).join(' · ')
  const language = detectLanguageMode(cleanUtterance, previous?.language)

  // Always check full conversation memory for emergencies and domain
  const emergencySignals = extractEmergencySignals(`${mergedRawDetails} ${cleanUtterance}`)
  const domainTopic = detectDomainTopic(mergedRawDetails, previous?.domainTopic)
  const emergencyDetected =
    emergencySignals.length > 0 ||
    domainTopic === 'electrical_hazard' ||
    domainTopic === 'medical_emergency' ||
    domainTopic === 'fire_gas_hazard' ||
    domainTopic === 'security_threat'

  // Preserve & enrich Issue Summary cleanly
  let issueSummary = previous?.issueSummary ?? ''
  if (!issueSummary && cleanUtterance.length >= 5 && !/^(hi|hello|hey|help|yes|no|ok|haan|nahi)$/i.test(cleanUtterance)) {
    issueSummary = summarizeCoreTopic(cleanUtterance)
  }

  // Merge Building & Exact Spot incrementally (remembering Hostel vs Academic context!)
  const { building, nextHint } = extractBuildingWithMemory(
    cleanUtterance,
    previous?.building ?? '',
    previous?.buildingHint ?? '',
  )
  const exactSpot = extractExactSpot(cleanUtterance, previous?.exactSpot ?? '', lastAskedSlot)
  const locationCombined = [building, exactSpot].filter(Boolean).join(' · ') || building || exactSpot

  const startedWhen = extractStartedWhen(cleanUtterance, previous?.startedWhen ?? '', lastAskedSlot)

  // Context-specific slot extraction driven by what we asked or what caller volunteered
  let visibleSmokeOrFire = previous?.visibleSmokeOrFire ?? null
  if (/\b(smoke|fire|flame|dhua|आग|धुआं)\b/i.test(cleanUtterance) && !/\bno smoke|no fire\b/i.test(cleanUtterance)) {
    visibleSmokeOrFire = true
  } else if (lastAskedSlot === 'smoke_or_fire') {
    const yn = parseYesNo(cleanUtterance)
    if (yn !== null) visibleSmokeOrFire = yn
  }

  let confirmEmergency = previous?.confirmEmergency ?? null
  if (lastAskedSlot === 'confirm_emergency') {
    const yn = parseYesNo(cleanUtterance)
    confirmEmergency = yn !== null ? yn : true
  }

  let classAffected = previous?.classAffected ?? null
  if (/\b(class is going|ongoing class|lecture affected|students waiting|session stopped)\b/i.test(cleanUtterance)) {
    classAffected = true
  } else if (lastAskedSlot === 'class_affected') {
    const yn = parseYesNo(cleanUtterance)
    if (yn !== null) classAffected = yn
  }

  let waterContaminated = previous?.waterContaminated ?? null
  if (/\b(foul smell|dirty|discolored|unusable|drinking|stink|muddy|contaminated)\b/i.test(cleanUtterance) && lastAskedSlot === 'water_contamination') {
    waterContaminated = true
  } else if (lastAskedSlot === 'water_contamination') {
    const yn = parseYesNo(cleanUtterance)
    if (yn !== null) waterContaminated = yn
  }

  let affectedArea = previous?.affectedArea ?? ''
  if (lastAskedSlot === 'affected_area' && cleanUtterance.length >= 2) {
    affectedArea = cleanText(cleanUtterance)
  } else if (/\b(entire|whole|all rooms|multiple students|everyone|whole floor|entire wing)\b/i.test(cleanUtterance)) {
    affectedArea = cleanText(cleanUtterance)
  }

  let safetyConcern = emergencyDetected ? true : previous?.safetyConcern ?? null
  let safetyOrImpact =
    emergencyDetected
      ? `Critical safety risk (${emergencySignals.join(', ') || domainTopic.replace('_', ' ')})`
      : previous?.safetyOrImpact ?? ''

  if (lastAskedSlot === 'safety_risk') {
    const yn = parseYesNo(cleanUtterance)
    if (yn !== null) {
      safetyConcern = yn
      safetyOrImpact = yn ? cleanText(cleanUtterance) : 'No immediate physical safety risk reported'
    } else if (cleanUtterance.length >= 4) {
      safetyConcern = true
      safetyOrImpact = cleanText(cleanUtterance)
    }
  } else if (/\b(slippery|hazardous|unsafe|blocking|trip hazard|short circuit|fire risk|flooding)\b/i.test(cleanUtterance)) {
    safetyConcern = true
    safetyOrImpact = cleanText(cleanUtterance)
  }

  let severityNote = previous?.severityNote ?? ''
  if (lastAskedSlot === 'severity_impact' || lastAskedSlot === 'injured_status') {
    severityNote = cleanText(cleanUtterance)
    if (safetyConcern === null) {
      const yn = parseYesNo(cleanUtterance)
      if (yn !== null) safetyConcern = yn
      else if (/\b(urgent|high|critical|severe|emergency|bad|dangerous|serious)\b/i.test(cleanUtterance)) safetyConcern = true
      else safetyConcern = false
    }
  }

  const turnNotes = { ...(previous?.turnNotes ?? {}) }
  if (lastAskedSlot && cleanUtterance) {
    turnNotes[lastAskedSlot] = cleanUtterance
  }

  const askedSlots = [...(previous?.askedSlots ?? [])]

  const collectedDraft: VoiceCollectedFields = {
    title: '',
    issueSummary,
    rawDetails: mergedRawDetails,
    domainTopic,
    building,
    buildingHint: nextHint,
    exactSpot,
    locationCombined,
    startedWhen,
    severityNote,
    safetyOrImpact,
    affectedArea,
    additionalNotes: Object.entries(turnNotes)
      .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`)
      .join(' · '),
    safetyConcern,
    visibleSmokeOrFire,
    confirmEmergency,
    classAffected,
    waterContaminated,
    askedSlots,
    turnNotes,
    language,
  }
  collectedDraft.title = buildSynthesizedTitle(collectedDraft)

  const missingSlots = getRelevantMissingSlots(collectedDraft, domainTopic)

  if (missingSlots.length === 0) {
    return {
      status: 'ready_for_review',
      nextQuestion: buildAdaptiveQuestion('complete', domainTopic, collectedDraft, emergencyDetected),
      collected: collectedDraft,
      missingSlots: [],
      emergencyDetected,
      emergencySignals,
    }
  }

  const nextSlot = missingSlots[0]
  if (!askedSlots.includes(nextSlot)) {
    collectedDraft.askedSlots = [...askedSlots, nextSlot]
  }

  return {
    status: 'needs_info',
    nextQuestion: buildAdaptiveQuestion(nextSlot, domainTopic, collectedDraft, emergencyDetected),
    targetSlot: nextSlot,
    collected: collectedDraft,
    missingSlots,
    emergencyDetected,
    emergencySignals,
  }
}

export function buildVoiceStructuredDescription(collected: VoiceCollectedFields, turns: VoiceTurn[]): string {
  const parts: string[] = []
  if (collected.rawDetails) parts.push(`Caller report: "${collected.rawDetails}"`)
  if (collected.locationCombined) parts.push(`Location: ${collected.locationCombined}`)
  if (collected.startedWhen) parts.push(`Started: ${collected.startedWhen}`)
  if (collected.visibleSmokeOrFire !== null) {
    parts.push(`Visible smoke/fire: ${collected.visibleSmokeOrFire ? 'Yes' : 'No'}`)
  }
  if (collected.classAffected !== null) {
    parts.push(`Class currently affected: ${collected.classAffected ? 'Yes' : 'No'}`)
  }
  if (collected.waterContaminated !== null) {
    parts.push(`Water supply affected: ${collected.waterContaminated ? 'Yes' : 'No'}`)
  }
  if (collected.affectedArea) parts.push(`Affected area: ${collected.affectedArea}`)
  if (collected.safetyOrImpact) parts.push(`Safety impact: ${collected.safetyOrImpact}`)
  if (collected.severityNote) parts.push(`Severity context: ${collected.severityNote}`)
  if (turns.length > 0) parts.push(`Resolvex Voice Call (${turns.length} turns)`)
  return parts.join(' | ')
}

export function normalizeFallbackBuilding(building: string, locationText: string): string {
  if (building && campusBuildings.includes(building as (typeof campusBuildings)[number])) {
    return building
  }
  const analyzed = analyzeComplaintLocally({ title: locationText, location: locationText })
  if (analyzed.department === 'Hostel' || analyzed.department === 'Plumbing') return 'Hostel Block B'
  if (analyzed.department === 'IT') return 'Academic Block A'
  if (analyzed.department === 'Security') return 'Main Gate & Parking'
  return campusBuildings[0]
}
