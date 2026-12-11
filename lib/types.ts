export type UserRole = 'student' | 'staff' | 'admin'

export type DepartmentName = 'Electrical' | 'Plumbing' | 'IT' | 'Hostel' | 'Administration' | 'Security'

export type Priority = 'critical' | 'high' | 'medium' | 'low'

export type Status = 'submitted' | 'under_review' | 'assigned' | 'in_progress' | 'resolved'

export type VerificationStatus = 'pending' | 'confirmed' | 'reopened'

export type EscalationTier = 0 | 1 | 2 | 3 // 0: None, 1: 24h Dept Head, 2: 48h Admin Officer, 3: 72h Principal

export type VoiceLanguage = 'en-IN' | 'hi-IN'

export type TimelineStage = Status | 'verified' | 'reopened' | 'escalated' | 'info_requested'

export interface TimelineEvent {
  id: string
  stage: TimelineStage
  label: string
  detail?: string
  actor?: string
  at: string
  done: boolean
}

export interface ComplaintRemark {
  id: string
  author: string
  role: UserRole | 'system'
  type: 'remark' | 'info_request' | 'student_reply' | 'escalation' | 'resolution'
  text: string
  createdAt: string
}

export interface ComplaintFeedback {
  staffRating: number // 1-5
  resolutionSatisfaction: 'Very Satisfied' | 'Satisfied' | 'Neutral' | 'Dissatisfied'
  serviceQualityFeedback: string
  submittedAt: string
}

export type EvidenceRelevance =
  | 'Supports the report'
  | 'Partially supports the report'
  | 'Doesn’t show the reported issue'
  | 'Can’t assess'

export type EvidenceIntegrity =
  | 'No obvious signs of alteration'
  | 'Possible alteration — staff review'
  | 'Can’t assess from the image'

export interface PhotoEvidenceAnalysis {
  relevance: EvidenceRelevance
  imageIntegrity: EvidenceIntegrity
  visibleObservations: string
  reason: string
  suggestedNextStep?: string
  analyzedAt?: string
  model?: string
}

export type PhotoEvidenceReview =
  | ({
      status: 'verified'
    } & PhotoEvidenceAnalysis)
  | {
      status: 'awaiting_staff_review'
      analyzedAt?: string
    }

export interface ImageAssessmentReport {
  imageReceived: boolean
  imageName: string
  fileSizeKb?: number
  issueAssessment: string
  riskAnalysis: string
  departmentRecommendation: string
  priorityRecommendation: string
  disclaimer: string
  generatedAt: string
}

export interface TriageAnalysis {
  category: string
  department: DepartmentName
  displayDepartment?: string
  priority: Priority
  priorityLabel?: string
  slaHours: number
  estimatedResolutionText: string
  escalationLevel?: string
  summary: string
  executiveSummary?: string
  recommendedAction?: string
  reasoning: string
  safetyRisk: boolean
  isEmergency: boolean
  emergencyKeywords: string[]
  confidence: number
  riskScore?: number
  affectedArea?: string
  similarReportsCount?: number
  similarComplaintSummary?: string
  estimatedImpactStudents?: number
  insightsObservations?: string[]
  imageAssessment?: ImageAssessmentReport
  selfHelp: string[]
  detectedLanguage: 'English' | 'Hindi' | 'Bilingual (Hindi + English)'
  owner: string
}

export interface Complaint {
  id: string
  title: string
  description: string
  category: string
  location: string
  building: string
  status: Status
  priority: Priority
  department: DepartmentName
  ownerId: string
  owner: string
  studentId: string
  submittedBy: string
  studentRollNo: string
  createdAt: string
  createdAtIso: string
  slaHours: number
  estimatedResolutionText: string
  hoursElapsed: number
  isEmergency: boolean
  emergencyKeywords: string[]
  safetyRisk: boolean
  language: 'English' | 'Hindi' | 'Bilingual (Hindi + English)'
  voiceUsed?: boolean
  imageDataUrl?: string
  imageName?: string
  photoEvidenceReview?: PhotoEvidenceReview
  acceptedByStaff: boolean
  infoRequested: boolean
  infoRequestPrompt?: string
  escalationTier: EscalationTier
  escalatedTo?: string
  verificationStatus: VerificationStatus
  reopenCount: number
  reopenReason?: string
  aiSummary: string
  aiReasoning: string
  aiConfidence?: number
  similarReportsCount?: number
  estimatedImpactStudents?: number
  selfHelp: string[]
  resolvedAt?: string
  resolutionHours?: number
  feedback?: ComplaintFeedback
  remarks: ComplaintRemark[]
  timeline: TimelineEvent[]
}

export interface CampusNotification {
  id: string
  recipientRole: UserRole | 'all'
  recipientId?: string
  complaintId: string
  title: string
  message: string
  kind: 'assignment' | 'progress' | 'resolution' | 'info_request' | 'escalation' | 'emergency' | 'reopen' | 'feedback'
  read: boolean
  createdAt: string
}

export interface DepartmentConfig {
  id: string
  name: DepartmentName
  headName: string
  headEmail: string
  defaultSlaHours: number
  active: boolean
  description: string
}

export interface StaffMember {
  id: string
  name: string
  email: string
  department: DepartmentName
  designation: string
  active: boolean
  resolvedCount: number
  avgResolutionHours: number
  rating: number
}

export interface CategoryConfig {
  id: string
  name: string
  defaultDepartment: DepartmentName
  defaultPriority: Priority
  active: boolean
}

export interface UserAccount {
  id: string
  name: string
  email: string
  passwordHash: string
  role: UserRole
  rollNo?: string
  program?: string
  department?: DepartmentName
  title?: string
  isPrincipal?: boolean
}

export interface ResolutionPlan {
  diagnosis: string
  steps: { title: string; detail: string }[]
  materials: string[]
  estimatedHours: number
  safetyNote: string
  studentUpdate: string
}

export interface AdminInsights {
  headline: string
  summaryBullets?: string[]
  recommendedPriority?: string
  findings: {
    title: string
    detail: string
    severity: 'risk' | 'watch' | 'positive'
    department: string
  }[]
  recommendations: {
    action: string
    owner: string
    impact: string
  }[]
}

export const statusMeta: Record<Status, { label: string; stepIndex: number; className: string; dot: string }> = {
  submitted: { label: 'Submitted', stepIndex: 0, className: 'bg-muted text-muted-foreground', dot: 'bg-muted-foreground' },
  under_review: { label: 'Under Review', stepIndex: 1, className: 'bg-accent-soft text-accent', dot: 'bg-accent' },
  assigned: { label: 'Assigned', stepIndex: 2, className: 'bg-info-soft text-info', dot: 'bg-info' },
  in_progress: { label: 'In Progress', stepIndex: 3, className: 'bg-warning-soft text-warning', dot: 'bg-warning' },
  resolved: { label: 'Resolved', stepIndex: 4, className: 'bg-success-soft text-success', dot: 'bg-success' },
}

export const priorityMeta: Record<
  Priority,
  { label: string; rank: number; className: string; badgeClass: string; examples: string }
> = {
  critical: {
    label: 'Critical',
    rank: 0,
    className: 'text-danger',
    badgeClass: 'bg-danger-soft text-danger border-danger/30',
    examples: 'Fire, Electrical hazards, Security threats',
  },
  high: {
    label: 'High',
    rank: 1,
    className: 'text-warning',
    badgeClass: 'bg-warning-soft text-warning border-warning/30',
    examples: 'Water leakage, Internet outage',
  },
  medium: {
    label: 'Medium',
    rank: 2,
    className: 'text-info',
    badgeClass: 'bg-info-soft text-info border-info/30',
    examples: 'Equipment malfunction',
  },
  low: {
    label: 'Low',
    rank: 3,
    className: 'text-muted-foreground',
    badgeClass: 'bg-surface text-muted-foreground border-border',
    examples: 'General requests',
  },
}

export const campusBuildings = [
  'Academic Block A',
  'Academic Block B',
  'Science & Lab Block',
  'Central Library',
  'Hostel Block A',
  'Hostel Block B',
  'Hostel Block C',
  'Hostel Block D',
  'Canteen & Mess Hall',
  'Main Gate & Parking',
  'Administrative Wing',
  'Sports Complex',
] as const

export const escalationTierMeta: Record<
  EscalationTier,
  { label: string; thresholdHours: number; targetRole: string; badgeClass: string }
> = {
  0: { label: 'Within SLA', thresholdHours: 0, targetRole: 'Assigned Staff', badgeClass: 'bg-success-soft text-success' },
  1: { label: '24h Escalation · Dept Head', thresholdHours: 24, targetRole: 'Department Head', badgeClass: 'bg-warning-soft text-warning' },
  2: { label: '48h Escalation · Admin Officer', thresholdHours: 48, targetRole: 'Administrative Officer', badgeClass: 'bg-accent-soft text-accent' },
  3: { label: '72h Escalation · Principal', thresholdHours: 72, targetRole: 'Principal', badgeClass: 'bg-danger-soft text-danger' },
}
