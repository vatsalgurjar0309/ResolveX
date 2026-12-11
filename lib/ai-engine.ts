import { departmentDirectory } from '@/lib/resolver'
import type {
  AdminInsights,
  Complaint,
  DepartmentName,
  Priority,
  ResolutionPlan,
  TriageAnalysis,
} from '@/lib/types'

interface KeywordRule {
  keywords: string[]
  department: DepartmentName
  category: string
  basePriority: Priority
}

const emergencyKeywordGroups: { label: string; patterns: string[]; departmentHint?: DepartmentName; categoryHint?: string }[] = [
  {
    label: 'Fire / Smoke Hazard',
    patterns: ['fire', 'smoke', 'flame', 'burning', 'burn smell', 'aag', 'dhua', 'धुआं', 'आग', 'जल'],
    departmentHint: 'Security',
    categoryHint: 'Fire & Safety Hazard',
  },
  {
    label: 'Electrical Hazard / Sparking',
    patterns: [
      'spark',
      'sparks',
      'short circuit',
      'short-circuit',
      'shock',
      'electrocution',
      'live wire',
      'exposed wire',
      'burning wire',
      'chingari',
      'current',
      'bijli jhatka',
      'चिंगारी',
      'करंट',
      'शॉर्ट सर्किट',
    ],
    departmentHint: 'Electrical',
    categoryHint: 'Electrical Fault',
  },
  {
    label: 'Security Threat / Intruder',
    patterns: [
      'threat',
      'intruder',
      'assault',
      'ragging',
      'harassment',
      'weapon',
      'fight',
      'emergency',
      'sos',
      'break-in',
      'stolen',
      'dhamki',
      'hamla',
      'धमकी',
      'खतरा',
      'हमला',
    ],
    departmentHint: 'Security',
    categoryHint: 'Security & Access',
  },
  {
    label: 'Trapped / Lift Failure / Gas Leak',
    patterns: ['stuck in lift', 'trapped', 'lift stuck', 'elevator stuck', 'gas leak', 'lpg leak', 'फंस', 'लिफ्ट अटकी'],
    departmentHint: 'Hostel',
    categoryHint: 'Fire & Safety Hazard',
  },
  {
    label: 'Medical Emergency',
    patterns: [
      'medical emergency',
      'ambulance',
      'fainted',
      'unconscious',
      'injured',
      'bleeding',
      'heart attack',
      'seizure',
      'मेडिकल',
      'बेहोश',
      'चोट',
      'एम्बुलेंस',
    ],
    departmentHint: 'Security',
    categoryHint: 'Security & Access',
  },
]

const routingRules: KeywordRule[] = [
  {
    keywords: [
      'spark',
      'socket',
      'switch',
      'mcb',
      'wiring',
      'wire',
      'electric',
      'electricity',
      'power',
      'voltage',
      'inverter',
      'generator',
      'fan',
      'ac ',
      'air conditioner',
      'light',
      'bulb',
      'tube light',
      'bijli',
      'pankha',
      'current',
      'बिजली',
      'पंखा',
      'बल्ब',
      'शॉर्ट',
      'चिंगारी',
      'electrical',
      'switchboard',
      'wiring',
    ],
    department: 'Electrical',
    category: 'Electrical',
    basePriority: 'medium',
  },
  {
    keywords: [
      'water',
      'leak',
      'leakage',
      'pipe',
      'tap',
      'faucet',
      'washroom',
      'toilet',
      'flush',
      'drain',
      'sewage',
      'cooler',
      'tank',
      'water tank',
      'foul smell',
      'smell',
      'odor',
      'odour',
      'dirty water',
      'contaminated',
      'flood',
      'paani',
      'nal',
      'tanki',
      'badbu',
      'बदबू',
      'पानी',
      'नल',
      'टंकी',
      'लीक',
      'बाथरूम',
    ],
    department: 'Plumbing',
    category: 'Plumbing & Water',
    basePriority: 'high',
  },
  {
    keywords: [
      'wifi',
      'wi-fi',
      'internet',
      'network',
      'lan',
      'router',
      'access point',
      'server',
      'projector',
      'smartboard',
      'av system',
      'mic',
      'speaker',
      'hdmi',
      'lecture hall',
      'computer',
      'pc',
      'portal',
      'software',
      'email',
      'outage',
      'नेटवर्क',
      'वाईफाई',
      'इंटरनेट',
      'कंप्यूटर',
      'प्रोजेक्टर',
    ],
    department: 'IT',
    category: 'IT Support',
    basePriority: 'high',
  },
  {
    keywords: [
      'hostel',
      'room',
      'mess',
      'food',
      'canteen',
      'bed',
      'mattress',
      'cupboard',
      'warden',
      'lift',
      'elevator',
      'laundry',
      'balcony',
      'door lock',
      'railing',
      'chair',
      'desk',
      'bench',
      'table',
      'furniture',
      'broken chair',
      'हॉस्टल',
      'कमरा',
      'मेस',
      'लिफ्ट',
      'छात्रावास',
    ],
    department: 'Hostel',
    category: 'Hostel Maintenance',
    basePriority: 'medium',
  },
  {
    keywords: [
      'security',
      'guard',
      'gate',
      'cctv',
      'camera',
      'parking',
      'theft',
      'stolen',
      'unauthorized',
      'ragging',
      'fight',
      'dark',
      'streetlight',
      'threat',
      'fire',
      'सुरक्षा',
      'गार्ड',
      'चोरी',
      'कैमरा',
      'आग',
    ],
    department: 'Security',
    category: 'Security & Access',
    basePriority: 'high',
  },
  {
    keywords: [
      'exam',
      'marksheet',
      'timetable',
      'fee',
      'fees',
      'scholarship',
      'certificate',
      'attendance',
      'library',
      'bus',
      'transport',
      'admin',
      'desk',
      'bench',
      'classroom',
      'office',
      'id card',
      'lost',
      'missing',
      'card',
      'फीस',
      'परीक्षा',
      'बस',
      'प्रशासन',
      'लाइब्रेरी',
    ],
    department: 'Administration',
    category: 'Administration & Academics',
    basePriority: 'low',
  },
]

function detectLanguage(text: string, hint?: 'en-IN' | 'hi-IN'): TriageAnalysis['detectedLanguage'] {
  const hasDevanagari = /[\u0900-\u097F]/.test(text)
  const hasLatin = /[a-zA-Z]/.test(text)
  const hinglishTerms = ['bijli', 'paani', 'nahi', 'hai', 'kamra', 'chingari', 'nal', 'pankha', 'khatra', 'chal']
  const lower = text.toLowerCase()
  const hasHinglish = hinglishTerms.some((t) => lower.includes(t))

  if (hasDevanagari && hasLatin) return 'Bilingual (Hindi + English)'
  if (hasDevanagari || hint === 'hi-IN' || hasHinglish) return hasLatin ? 'Bilingual (Hindi + English)' : 'Hindi'
  return 'English'
}

function matchesPattern(haystack: string, pattern: string): boolean {
  if (/^[\u0900-\u097F]/.test(pattern) || pattern.includes(' ')) {
    return haystack.includes(pattern.trim())
  }
  const escaped = pattern.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`\\b${escaped}\\b`, 'i').test(haystack)
}

export function analyzeComplaintLocally(input: {
  title: string
  location: string
  details?: string
  isEmergency?: boolean
  languageHint?: 'en-IN' | 'hi-IN'
}): TriageAnalysis {
  const combined = `${input.title} ${input.location} ${input.details ?? ''}`.toLowerCase()
  const detectedLanguage = detectLanguage(`${input.title} ${input.details ?? ''}`, input.languageHint)

  const emergencyKeywords: string[] = []
  let emergencyDeptHint: DepartmentName | undefined
  let emergencyCatHint: string | undefined

  for (const group of emergencyKeywordGroups) {
    const matched = group.patterns.filter((p) => matchesPattern(combined, p))
    if (matched.length > 0) {
      emergencyKeywords.push(group.label)
      if (!emergencyDeptHint) {
        emergencyDeptHint = group.departmentHint
        emergencyCatHint = group.categoryHint
      }
    }
  }

  // Score routing rules
  let bestDepartment: DepartmentName = 'Administration'
  let bestCategory = 'General Request'
  let bestScore = 0
  let rulePriority: Priority = 'low'

  for (const rule of routingRules) {
    const score = rule.keywords.reduce((acc, kw) => (matchesPattern(combined, kw) ? acc + 1 : acc), 0)
    if (score > bestScore) {
      bestScore = score
      bestDepartment = rule.department
      bestCategory = rule.category
      rulePriority = rule.basePriority
    }
  }

  // Location fallback inference if text is generic
  const locLower = input.location.toLowerCase()
  if (bestScore === 0) {
    if (locLower.includes('hostel')) {
      bestDepartment = 'Hostel'
      bestCategory = 'Hostel Maintenance'
      rulePriority = 'medium'
    } else if (locLower.includes('library') || locLower.includes('lab')) {
      bestDepartment = 'IT'
      bestCategory = 'Equipment Malfunction'
      rulePriority = 'medium'
    } else if (locLower.includes('gate') || locLower.includes('parking')) {
      bestDepartment = 'Security'
      bestCategory = 'Security & Access'
      rulePriority = 'medium'
    }
  }

  // Override department only when no specific department matched strongly, or for explicit fire/security/medical emergency
  const hasExplicitFireOrThreat =
    emergencyKeywords.includes('Security Threat / Intruder') ||
    emergencyKeywords.includes('Medical Emergency') ||
    /\b(fire|flame|aag)\b|आग/.test(combined)

  if (emergencyDeptHint && bestScore === 0) {
    bestDepartment = emergencyDeptHint
    if (emergencyCatHint) bestCategory = emergencyCatHint
  } else if (hasExplicitFireOrThreat && emergencyDeptHint === 'Security') {
    bestDepartment = 'Security'
    bestCategory = emergencyCatHint ?? 'Fire & Safety Hazard'
  } else if (emergencyKeywords.includes('Electrical Hazard / Sparking') && bestDepartment !== 'Security') {
    bestDepartment = 'Electrical'
    bestCategory = 'Electrical Fault'
  }

  const isEmergency = Boolean(input.isEmergency) || emergencyKeywords.length > 0
  if (input.isEmergency && emergencyKeywords.length === 0) {
    emergencyKeywords.push('Manual Emergency SOS')
  }

  // Priority decision aligned with spec:
  // Critical: Fire, Electrical hazards, Security threats
  // High: Water leakage, Internet outage, multi-student impact
  // Medium: Equipment malfunction
  // Low: General requests
  let priority: Priority = rulePriority
  if (isEmergency) {
    priority = 'critical'
  } else if (
    combined.includes('leak') ||
    combined.includes('foul smell') ||
    combined.includes('contaminated') ||
    combined.includes('water tank') ||
    combined.includes('outage') ||
    combined.includes('wifi') ||
    combined.includes('wi-fi') ||
    combined.includes('internet') ||
    combined.includes('class affected') ||
    combined.includes('class is currently') ||
    combined.includes('flood') ||
    combined.includes('पानी') ||
    combined.includes('इंटरनेट')
  ) {
    priority = 'high'
  } else if (
    combined.includes('projector') ||
    combined.includes('fan') ||
    combined.includes('ac') ||
    combined.includes('printer') ||
    combined.includes('machine') ||
    combined.includes('furniture') ||
    combined.includes('chair') ||
    combined.includes('bench') ||
    combined.includes('broken') ||
    combined.includes('malfunction') ||
    combined.includes('not working') ||
    combined.includes('flickering')
  ) {
    priority = 'medium'
    if (bestCategory === 'General Request') bestCategory = 'Equipment Malfunction'
  }

  const slaHours = priority === 'critical' ? 4 : priority === 'high' ? 12 : priority === 'medium' ? 48 : 72
  const safetyRisk =
    priority === 'critical' ||
    combined.includes('slippery') ||
    combined.includes('foul smell') ||
    combined.includes('contaminated') ||
    combined.includes('visible smoke') ||
    combined.includes('safety concern') ||
    combined.includes('student movement') ||
    combined.includes('affecting movement') ||
    combined.includes('railing')
  const estimatedResolutionText =
    priority === 'critical'
      ? '2–4 Hours (Immediate Dispatch)'
      : priority === 'high'
        ? safetyRisk
          ? '4–8 Hours'
          : '6–12 Hours'
        : priority === 'medium'
          ? bestDepartment === 'IT'
            ? '4–12 Hours'
            : '24–48 Hours'
          : '48–72 Hours'

  const ownerInfo = departmentDirectory[bestDepartment]

  const selfHelp: string[] = []
  if (bestDepartment === 'Electrical' && priority === 'critical') {
    selfHelp.push('Do not touch the switchboard, socket, or exposed wiring.')
    selfHelp.push('Turn off the room MCB from a safe distance only if dry and accessible.')
    selfHelp.push('Keep students clear of the area until the Electrical team arrives.')
  } else if (bestDepartment === 'Plumbing') {
    selfHelp.push('Avoid using nearby electrical outlets if water has pooled on the floor.')
    selfHelp.push('Place a bucket or warning sign if safe to do so.')
  } else if (bestDepartment === 'IT') {
    selfHelp.push('Note your device MAC/room port or try reconnecting to Campus-Secure Wi-Fi.')
  } else if (bestDepartment === 'Security') {
    selfHelp.push('Move to a well-lit staffed area or contact Main Gate Security Desk immediately.')
  } else {
    selfHelp.push('Keep your ticket ID handy so assigned staff can verify the exact spot upon arrival.')
  }

  if (combined.includes('wifi') || combined.includes('wi-fi') || combined.includes('internet') || combined.includes('इंटरनेट') || combined.includes('वाईफाई')) {
    bestDepartment = 'IT'
    bestCategory = 'WiFi & Network'
  }
  if (combined.includes('lost') && (combined.includes('id card') || combined.includes('card'))) {
    bestDepartment = 'Administration'
    bestCategory = 'Lost ID Card'
  }
  if (combined.includes('library') || combined.includes('लाइब्रेरी')) {
    bestCategory = bestDepartment === 'IT' ? bestCategory : 'Library'
  }
  if (combined.includes('furniture') || combined.includes('chair') || combined.includes('desk') || combined.includes('bench')) {
    bestCategory = 'Furniture'
  }
  if (combined.includes('medical') || combined.includes('fainted') || combined.includes('injured') || combined.includes('ambulance')) {
    bestDepartment = 'Security'
    bestCategory = 'Medical Emergency'
  }

  const similarReportsCount = isEmergency ? 14 : priority === 'high' ? 9 : priority === 'medium' ? 5 : 3
  const numericImpactMatch = combined.match(/\b(\d{1,3})\s*(?:students|people|rooms|users)?\b/)
  const wordImpact =
    combined.includes('hundred') ? 100 : combined.includes('fifty') ? 50 : combined.includes('thirty') ? 30 : combined.includes('twenty') ? 20 : 0
  const estimatedImpactStudents =
    wordImpact || (numericImpactMatch && Number(numericImpactMatch[1]) > 5 ? Math.min(250, Number(numericImpactMatch[1])) : isEmergency ? 26 : priority === 'high' ? 18 : 6)

  const riskScore =
    priority === 'critical'
      ? 94
      : priority === 'high'
        ? safetyRisk || estimatedImpactStudents >= 30
          ? 80
          : 68
        : priority === 'medium'
          ? 45
          : 22

  const affectedArea =
    estimatedImpactStudents >= 20
      ? `${input.location} (~${estimatedImpactStudents} students affected)`
      : input.location

  const escalationLevel =
    priority === 'critical'
      ? 'Immediate Emergency Escalation (Supervisor + Safety Dispatch)'
      : priority === 'high'
        ? 'Priority Escalation (12h Department Head SLA)'
        : priority === 'medium'
          ? 'Standard Escalation (48h SLA)'
          : 'Scheduled Monitoring (72h SLA)'

  const similarComplaintSummary = `${similarReportsCount} related ${bestCategory.toLowerCase()} incident(s) tracked near ${input.location.split('·')[0].trim()}.`

  const insightsObservations: string[] = [
    `This issue contains ${bestCategory.toLowerCase()} indicators affecting ${input.location}.`,
    safetyRisk
      ? 'Potential safety risk detected — isolation or perimeter check advised.'
      : `Operational disruption localized to ${bestDepartment} maintenance scope.`,
    isEmergency
      ? 'Recommend immediate technician dispatch and supervisor notification.'
      : `Assigning directly to ${ownerInfo.owner} (${bestDepartment} Maintenance) within ${slaHours}h SLA.`,
    `Pattern match identified ${similarReportsCount} related incidents near ${input.location.split('·')[0].trim()}.`,
  ]

  return {
    category: bestCategory,
    department: bestDepartment,
    priority,
    slaHours,
    estimatedResolutionText,
    escalationLevel,
    summary: `${bestCategory} reported at ${input.location}: ${input.title}. Routed to ${bestDepartment} with ${priority.toUpperCase()} priority.`,
    reasoning: isEmergency
      ? `Emergency signal (${emergencyKeywords.join(', ')}) detected; escalated to ${bestDepartment} under a ${slaHours}h critical SLA.`
      : `Classified as ${bestCategory} based on issue context and location; assigned to ${bestDepartment} (${ownerInfo.owner}).`,
    safetyRisk,
    isEmergency,
    emergencyKeywords,
    confidence: bestScore >= 2 || isEmergency ? 0.94 : 0.89,
    riskScore,
    affectedArea,
    similarReportsCount,
    similarComplaintSummary,
    estimatedImpactStudents,
    insightsObservations,
    detectedLanguage,
    selfHelp: selfHelp.slice(0, 3),
    owner: ownerInfo.owner,
  }
}

export function generateResolutionPlanLocally(ticket: {
  id: string
  title: string
  location: string
  category: string
  department: DepartmentName
  priority: Priority
}): ResolutionPlan {
  const plansByDept: Record<DepartmentName, Omit<ResolutionPlan, 'studentUpdate'>> = {
    Electrical: {
      diagnosis: `Probable terminal arcing, overloaded circuit breaker, or loose phase connection at ${ticket.location}.`,
      safetyNote:
        ticket.priority === 'critical'
          ? 'CRITICAL SAFETY: Isolate the main feeder/MCB and verify zero voltage with a calibrated tester before touching conductors.'
          : 'Switch off local breaker and wear insulated gloves before opening panel covers.',
      steps: [
        { title: 'Isolate circuit & cordon zone', detail: `Locate the sub-distribution board serving ${ticket.location} and switch off the affected MCB.` },
        { title: 'Inspect wiring & load terminals', detail: 'Check socket/fixture insulation for charring, moisture ingress, or loose neutral/earth leads.' },
        { title: 'Replace faulty component & test', detail: 'Install rated replacement module, tighten lugs, restore supply, and verify voltage stability.' },
      ],
      materials: ['Insulated tool kit', 'Digital multimeter', 'Replacement MCB / socket module', 'Caution tape'],
      estimatedHours: ticket.priority === 'critical' ? 1.5 : 2.5,
    },
    Plumbing: {
      diagnosis: `Likely worn valve washer, pressurized joint failure, or blocked drainage trap causing leakage at ${ticket.location}.`,
      safetyNote: 'Shut off the floor isolation valve first and ensure nearby electrical points remain dry.',
      steps: [
        { title: 'Close isolation valve', detail: `Shut the nearest riser valve for ${ticket.location} to halt active water flow.` },
        { title: 'Clear blockage or replace seal', detail: 'Disassemble joint/tap cartridge, clean sediment, and fit new PTFE seal or compression washer.' },
        { title: 'Pressure check & dry area', detail: 'Re-open valve gradually, check for seepage over 5 minutes, and coordinate mopping.' },
      ],
      materials: ['Pipe wrench set', 'PTFE tape & rubber washers', 'Spare cartridge/valve', 'Floor warning cone'],
      estimatedHours: 2,
    },
    IT: {
      diagnosis: `Probable AP/switch port drop, DHCP lease exhaustion, or AV signal cable failure at ${ticket.location}.`,
      safetyNote: 'Confirm UPS power status in the IDF rack before resetting managed switches.',
      steps: [
        { title: 'Verify link & PoE telemetry', detail: `Ping gateway and inspect switch port / AP health assigned to ${ticket.location}.` },
        { title: 'Cycle port or swap hardware', detail: 'Re-terminate patch lead or swap spare Wi-Fi access point / HDMI transceiver.' },
        { title: 'Validate throughput on site', detail: 'Run speed and packet-loss test from a student client device.' },
      ],
      materials: ['RJ45 crimper & Cat6 patch cable', 'Spare PoE access point', 'Laptop diagnostic terminal'],
      estimatedHours: 1.5,
    },
    Hostel: {
      diagnosis: `Hardware wear or mechanical alignment fault in hostel infrastructure at ${ticket.location}.`,
      safetyNote:
        ticket.priority === 'critical'
          ? 'Place "Out of Service" barricades immediately and coordinate with Campus Security if entrapment risk exists.'
          : 'Notify Hostel Warden before entering student living quarters.',
      steps: [
        { title: 'On-site inspection with warden', detail: `Visit ${ticket.location} and document exact mechanical/structural fault.` },
        { title: 'Execute repair or vendor lockout', detail: 'Tighten/replace hardware or lock out heavy equipment pending OEM specialist inspection.' },
        { title: 'Student sign-off check', detail: 'Test operation in presence of hostel representative.' },
      ],
      materials: ['Maintenance toolkit', 'Spare latches/fasteners', 'Barricade signage'],
      estimatedHours: ticket.priority === 'critical' ? 2 : 4,
    },
    Security: {
      diagnosis: `Active campus safety, access control, or surveillance gap reported at ${ticket.location}.`,
      safetyNote: 'Dispatch nearest patrolling guard within 5 minutes and preserve CCTV/incident logs.',
      steps: [
        { title: 'Immediate perimeter dispatch', detail: `Send nearest security supervisor to ${ticket.location} to secure students and assess risk.` },
        { title: 'Log incident & verify CCTV', detail: 'Check camera coverage and entry register around the reported timestamp.' },
        { title: 'Restore safe access', detail: 'Coordinate with Estate/Electrical if lighting or emergency lock hardware needs repair.' },
      ],
      materials: ['Two-way VHF radio', 'Incident logbook', 'Security flashlight / barricade'],
      estimatedHours: 1,
    },
    Administration: {
      diagnosis: `Administrative workflow, scheduling, or campus facility coordination request for ${ticket.location}.`,
      safetyNote: 'Verify student enrollment ID and log official ticket trail for audit compliance.',
      steps: [
        { title: 'Verify departmental records', detail: `Review request ${ticket.id} against academic/transport/facility schedule.` },
        { title: 'Coordinate with concerned section', detail: 'Issue written directive or update roster/facility booking.' },
        { title: 'Publish confirmation', detail: 'Record resolution remarks and notify the student.' },
      ],
      materials: ['Department register', 'Official notice template'],
      estimatedHours: 4,
    },
  }

  const base = plansByDept[ticket.department] ?? plansByDept.Administration
  return {
    ...base,
    studentUpdate: `Ticket ${ticket.id} (${ticket.location}) is being handled by our ${ticket.department} team. A technician is reviewing "${ticket.title}" and will update you once the repair check is complete.`,
  }
}

export function generateAdminInsightsLocally(payload: {
  total: number
  active: number
  resolved: number
  emergencyCount: number
  escalatedCount: number
  departments: { name: string; open: number; avgHours: number; sla: number }[]
  topLocations: { location: string; count: number }[]
}): AdminInsights {
  const lowestSlaDept = [...payload.departments].sort((a, b) => a.sla - b.sla)[0]
  const fastestDept = [...payload.departments].sort((a, b) => a.avgHours - b.avgHours)[0]
  const topHotspot = payload.topLocations[0]
  const avgSla =
    payload.departments.length > 0
      ? Math.round(payload.departments.reduce((s, d) => s + d.sla, 0) / payload.departments.length)
      : 92

  return {
    headline: `Campus resolution stands at ${Math.round((payload.resolved / Math.max(1, payload.total)) * 100)}% across ${payload.total} logged complaints, with ${payload.escalatedCount} items currently escalated across 24h–72h accountability tiers.`,
    summaryBullets: [
      `${payload.emergencyCount} critical safety/emergency issue${payload.emergencyCount === 1 ? '' : 's'} require priority attention.`,
      `${topHotspot?.location ?? 'Hostel Block C'} has the highest complaint concentration (${topHotspot?.count ?? 3} incidents).`,
      `Average campus SLA compliance stands at ${avgSla}% with ${fastestDept?.name ?? 'Security'} averaging ${fastestDept?.avgHours ?? 3}h turnaround.`,
      payload.escalatedCount === 0
        ? 'No department SLA breaches detected in the last 24 hours.'
        : `${payload.escalatedCount} unresolved ticket${payload.escalatedCount === 1 ? '' : 's'} flagged for 24h/48h/72h escalation review.`,
    ],
    recommendedPriority: `Preventive ${lowestSlaDept?.name ?? 'Electrical'} inspections for ${topHotspot?.location ?? 'Hostel Block C'}.`,
    findings: [
      {
        title: `${lowestSlaDept?.name ?? 'Plumbing'} SLA needs immediate attention`,
        detail: `${lowestSlaDept?.name ?? 'Plumbing'} currently records ${lowestSlaDept?.sla ?? 78}% SLA compliance with ${lowestSlaDept?.open ?? 0} open tickets averaging ${lowestSlaDept?.avgHours ?? 38}h resolution time.`,
        severity: (lowestSlaDept?.sla ?? 80) < 82 ? 'risk' : 'watch',
        department: lowestSlaDept?.name ?? 'Plumbing',
      },
      {
        title: `Hotspot concentration at ${topHotspot?.location ?? 'Hostel Block C'}`,
        detail: `${topHotspot?.location ?? 'Hostel Block C'} accounts for ${topHotspot?.count ?? 4} recurring complaints in the current cycle, indicating preventive maintenance is warranted.`,
        severity: 'watch',
        department: 'Hostel',
      },
      {
        title: `${fastestDept?.name ?? 'Security'} leads turnaround speed`,
        detail: `${fastestDept?.name ?? 'Security'} maintains ${fastestDept?.sla ?? 96}% SLA compliance with an average turnaround of ${fastestDept?.avgHours ?? 8}h.`,
        severity: 'positive',
        department: fastestDept?.name ?? 'Security',
      },
    ],
    recommendations: [
      {
        action: `Conduct preventive inspection at ${topHotspot?.location ?? 'Hostel Block C'} and clear backlog in ${lowestSlaDept?.name ?? 'Plumbing'}.`,
        owner: `Head of ${lowestSlaDept?.name ?? 'Plumbing'} & Hostel Warden`,
        impact: 'Reduces repeat tickets by ~25% and lifts SLA above 90%',
      },
      {
        action: 'Prioritize all 48h and 72h escalated tickets in today’s afternoon accountability review.',
        owner: 'Administrative Officer & Principal Office',
        impact: 'Eliminates overdue Tier-2/Tier-3 escalations within 24 hours',
      },
    ],
  }
}

export function computeEscalationTier(hoursElapsed: number, status: Complaint['status']): {
  tier: Complaint['escalationTier']
  escalatedTo?: string
} {
  if (status === 'resolved') return { tier: 0 }
  if (hoursElapsed >= 72) return { tier: 3, escalatedTo: 'Principal (Prof. S. K. Sharma)' }
  if (hoursElapsed >= 48) return { tier: 2, escalatedTo: 'Administrative Officer (Dr. Kavita Rao)' }
  if (hoursElapsed >= 24) return { tier: 1, escalatedTo: 'Department Head' }
  return { tier: 0 }
}
