import { campusBuildings, type DepartmentName, type TriageAnalysis } from '@/lib/types'

export type ChatCategoryId = 'wifi' | 'electricity' | 'water' | 'hostel' | 'other'

export interface ChatOption {
  id: string
  label: string
  hint?: string
  requiresText?: boolean
  isDangerous?: boolean
}

export interface ChatFollowUpConfig {
  id: string
  question: string
  options: ChatOption[]
}

export interface ChatCategoryConfig {
  id: ChatCategoryId
  label: string
  initialDepartment: DepartmentName
  departmentLabel: string
  problems: ChatOption[]
  getFollowUp: (problemId: string) => ChatFollowUpConfig | null
}

export const CHAT_CATEGORIES: ChatCategoryConfig[] = [
  {
    id: 'wifi',
    label: 'Wi-Fi',
    initialDepartment: 'IT',
    departmentLabel: 'IT Support',
    problems: [
      { id: 'wifi_cant_connect', label: "Can't connect" },
      { id: 'wifi_no_internet', label: 'Connected but no internet' },
      { id: 'wifi_slow', label: 'Slow internet' },
      { id: 'wifi_disconnecting', label: 'Keeps disconnecting' },
      { id: 'wifi_other', label: 'Other', requiresText: true },
    ],
    getFollowUp: () => ({
      id: 'wifi_scope',
      question: 'Who is affected by this Wi-Fi issue?',
      options: [
        { id: 'only_me', label: 'Only me' },
        { id: 'several_people', label: 'Several people' },
        { id: 'whole_area', label: 'Whole area' },
        { id: 'not_sure', label: 'Not sure' },
      ],
    }),
  },
  {
    id: 'electricity',
    label: 'Electricity',
    initialDepartment: 'Electrical',
    departmentLabel: 'Electrical',
    problems: [
      { id: 'elec_outage', label: 'Power outage' },
      { id: 'elec_light', label: 'Light not working' },
      { id: 'elec_fan', label: 'Fan not working' },
      { id: 'elec_socket', label: 'Socket issue' },
      { id: 'elec_sparks', label: 'Sparks or burning smell', isDangerous: true },
      { id: 'elec_other', label: 'Other', requiresText: true },
    ],
    getFollowUp: (problemId) => {
      if (problemId !== 'elec_outage') return null
      return {
        id: 'outage_scope',
        question: 'How wide is the power outage?',
        options: [
          { id: 'one_room', label: 'One room' },
          { id: 'a_floor', label: 'A floor' },
          { id: 'whole_block', label: 'Whole block' },
          { id: 'not_sure', label: 'Not sure' },
        ],
      }
    },
  },
  {
    id: 'water',
    label: 'Water & Plumbing',
    initialDepartment: 'Plumbing',
    departmentLabel: 'Plumbing',
    problems: [
      { id: 'water_leak', label: 'Water leak' },
      { id: 'water_none', label: 'No water' },
      { id: 'water_drain', label: 'Blocked drain' },
      { id: 'water_overflow', label: 'Overflow' },
      { id: 'water_other', label: 'Other', requiresText: true },
    ],
    getFollowUp: (problemId) => {
      if (problemId !== 'water_leak') return null
      return {
        id: 'leak_severity',
        question: 'What does the water leak look like?',
        options: [
          { id: 'dripping', label: 'Dripping' },
          { id: 'flowing', label: 'Flowing continuously' },
          { id: 'spreading', label: 'Causing water to spread' },
          { id: 'not_sure', label: 'Not sure' },
        ],
      }
    },
  },
  {
    id: 'hostel',
    label: 'Hostel',
    initialDepartment: 'Hostel',
    departmentLabel: 'Hostel Maintenance',
    problems: [
      { id: 'hostel_room', label: 'Room facility issue' },
      { id: 'hostel_washroom', label: 'Washroom issue' },
      { id: 'hostel_cleanliness', label: 'Cleanliness' },
      { id: 'hostel_door_lock', label: 'Door or lock issue' },
      { id: 'hostel_other', label: 'Other', requiresText: true },
    ],
    getFollowUp: () => null,
  },
  {
    id: 'other',
    label: 'Other',
    initialDepartment: 'Administration',
    departmentLabel: 'Administration',
    problems: [],
    getFollowUp: () => null,
  },
]

export interface ChatHelpTopic {
  id: 'reporting' | 'tracking' | 'reopening' | 'location'
  label: string
  title: string
  body: string
}

export const CHAT_HELP_TOPICS: ChatHelpTopic[] = [
  {
    id: 'reporting',
    label: 'Reporting an issue',
    title: 'How reporting works',
    body: 'You can report issues right here in Ask ResolveX, via the Report an Issue form, or with Talk To ResolveX voice intake. Pick a category, confirm your building and room, optionally attach a photo, and review the automated routing before sending.',
  },
  {
    id: 'tracking',
    label: 'Tracking a ticket',
    title: 'How live tracking works',
    body: 'Every ticket moves through 5 stages: Submitted, Under Review, Assigned, In Progress, and Resolved. Unresolved tickets automatically escalate at 24h (Dept Head), 48h (Admin Officer), and 72h (Principal).',
  },
  {
    id: 'reopening',
    label: 'Reopening a ticket',
    title: 'How reopening works',
    body: 'When staff mark an issue resolved, you can confirm it solved or click Reopen Complaint in the Student Portal. Reopening checks that you are on campus and asks for a short reason so the ticket returns to the department queue.',
  },
  {
    id: 'location',
    label: 'Location permission',
    title: 'Why campus location is checked',
    body: 'Student reporting and reopening require an on-campus location check. Your GPS coordinates are verified in memory only and are never saved in tickets or logs. If blocked, click the lock icon beside the address bar, set Location to Allow, and retry.',
  },
]

export type ChatStep =
  | 'welcome'
  | 'help_topic'
  | 'track_list'
  | 'location_check'
  | 'category'
  | 'problem'
  | 'problem_other_text'
  | 'follow_up'
  | 'building'
  | 'room'
  | 'media_or_note'
  | 'staff_choice'
  | 'analyzing'
  | 'routing_changed_staff'
  | 'review'
  | 'submitted'

export interface ChatDraft {
  categoryId?: ChatCategoryId
  problemId?: string
  problemLabel?: string
  otherText?: string
  followUpId?: string
  followUpLabel?: string
  isDangerous?: boolean
  building?: string
  roomDetail?: string
  note?: string
  imageDataUrl?: string
  imageName?: string
  assignmentMode: 'auto' | 'manual'
  selectedStaffId?: string
  selectedStaffName?: string
  selectedStaffRole?: string
  analysis?: TriageAnalysis & { similarReportsCount?: number; estimatedImpactStudents?: number }
  confirmedTicketId?: string
}

export function getCategoryConfig(categoryId?: ChatCategoryId): ChatCategoryConfig | undefined {
  return CHAT_CATEGORIES.find((c) => c.id === categoryId)
}

export function getBuildingsForCategory(categoryId?: ChatCategoryId): readonly string[] {
  if (categoryId === 'hostel') {
    const hostelFirst = campusBuildings.filter((b) => b.toLowerCase().includes('hostel'))
    const rest = campusBuildings.filter((b) => !b.toLowerCase().includes('hostel'))
    return [...hostelFirst, ...rest]
  }
  return campusBuildings
}

export function buildChatbotTriagePayload(draft: ChatDraft) {
  const cat = getCategoryConfig(draft.categoryId)
  const building = draft.building || campusBuildings[0]
  const room = (draft.roomDetail || '').trim()
  const location = room ? `${building} · ${room}` : building

  let title = ''
  if (draft.categoryId === 'other') {
    const raw = (draft.otherText || draft.note || '').trim()
    title = raw.length > 90 ? `${raw.slice(0, 87)}...` : raw || 'Campus issue reported via Ask ResolveX'
  } else if (draft.problemId?.endsWith('_other')) {
    const raw = (draft.otherText || '').trim()
    title = raw ? `${cat?.label ?? 'Campus'}: ${raw}` : `${cat?.label ?? 'Campus'} issue`
  } else {
    const prob = draft.problemLabel || 'Issue'
    const follow = draft.followUpLabel ? ` (${draft.followUpLabel})` : ''
    title = `${cat?.label ?? 'Campus'} · ${prob}${follow}`
  }

  const parts: string[] = []
  if (cat) parts.push(`Category: ${cat.label}`)
  if (draft.problemLabel) parts.push(`Problem: ${draft.problemLabel}`)
  if (draft.otherText?.trim()) parts.push(`Details: ${draft.otherText.trim()}`)
  if (draft.followUpLabel) parts.push(`Scope: ${draft.followUpLabel}`)
  parts.push(`Location: ${location}`)
  if (draft.note?.trim()) parts.push(`Student note: ${draft.note.trim()}`)

  return {
    title,
    details: parts.join('. '),
    location,
    building,
    isEmergency: Boolean(draft.isDangerous),
    imageName: draft.imageName,
  }
}

export function clearDownstreamFromStep(draft: ChatDraft, targetStep: ChatStep): ChatDraft {
  switch (targetStep) {
    case 'category':
      return { assignmentMode: 'auto' }
    case 'problem':
      return {
        categoryId: draft.categoryId,
        assignmentMode: 'auto',
      }
    case 'problem_other_text':
      return {
        categoryId: draft.categoryId,
        problemId: draft.problemId,
        problemLabel: draft.problemLabel,
        isDangerous: draft.isDangerous,
        assignmentMode: 'auto',
      }
    case 'follow_up':
      return {
        ...draft,
        followUpId: undefined,
        followUpLabel: undefined,
        analysis: undefined,
        selectedStaffId: undefined,
        selectedStaffName: undefined,
        selectedStaffRole: undefined,
        assignmentMode: 'auto',
      }
    case 'building':
      return {
        ...draft,
        building: undefined,
        roomDetail: undefined,
        analysis: undefined,
      }
    case 'room':
      return {
        ...draft,
        roomDetail: undefined,
        analysis: undefined,
      }
    case 'media_or_note':
      return {
        ...draft,
        analysis: undefined,
      }
    case 'staff_choice':
      return {
        ...draft,
        assignmentMode: 'auto',
        selectedStaffId: undefined,
        selectedStaffName: undefined,
        selectedStaffRole: undefined,
        analysis: undefined,
      }
    default:
      return draft
  }
}
