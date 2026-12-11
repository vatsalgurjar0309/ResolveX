import { formatNowLabel, fallbackHash } from '@/lib/auth-utils'
import {
  sendComplaintAssignedEmail,
  sendComplaintEscalatedEmail,
  sendComplaintResolvedEmail,
  sendStatusUpdatedEmail,
  type EmailDispatchResult,
} from '@/lib/email/mailer'
import { computeEscalationTier } from '@/lib/intelligence/engine'
import { departmentDirectory } from '@/lib/resolver'
import {
  seedAccounts,
  seedCategories,
  seedDepartments,
  seedStaff,
} from '@/lib/seed'
import { getSupabaseServer, getSupabaseEnvStatus } from '@/lib/supabase/server'
import type {
  CampusNotification,
  CategoryConfig,
  Complaint,
  ComplaintFeedback,
  ComplaintRemark,
  DepartmentConfig,
  DepartmentName,
  EscalationTier,
  PhotoEvidenceReview,
  Priority,
  StaffMember,
  Status,
  TimelineEvent,
  TimelineStage,
  TriageAnalysis,
  UserAccount,
  UserRole,
} from '@/lib/types'

export interface EscalationRecord {
  id: string
  complaintId: string
  tier: 1 | 2 | 3
  escalatedTo: string
  reason: string
  hoursElapsed: number
  resolved: boolean
  createdAt: string
}

export interface CampusBootstrapResult {
  configured: boolean
  missingEnv: string[]
  schemaReady: boolean
  schemaError?: string
  emptyDatabase: boolean
  users: Omit<UserAccount, 'passwordHash'>[]
  departments: DepartmentConfig[]
  staff: StaffMember[]
  categories: CategoryConfig[]
  complaints: Complaint[]
  notifications: CampusNotification[]
  escalations: EscalationRecord[]
}

function formatTs(iso?: string | null): string {
  if (!iso) return 'Just now'
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

type DbClient = NonNullable<ReturnType<typeof getSupabaseServer>>

async function lookupUserEmail(sb: DbClient, userId?: string | null): Promise<string> {
  if (!userId) return ''
  const { data } = await sb.from('users').select('email').eq('id', userId).maybeSingle()
  return typeof data?.email === 'string' ? data.email.trim() : ''
}

async function lookupStaffEmail(sb: DbClient, staffId?: string | null, department?: string | null): Promise<string> {
  if (staffId) {
    const { data } = await sb.from('staff').select('email, user_id').eq('id', staffId).maybeSingle()
    if (data?.email) return String(data.email).trim()
    if (data?.user_id) {
      const fromUser = await lookupUserEmail(sb, String(data.user_id))
      if (fromUser) return fromUser
    }
    return ''
  }
  if (department) {
    const { data } = await sb
      .from('staff')
      .select('email')
      .eq('department', department)
      .eq('active', true)
      .limit(1)
    if (data?.[0]?.email) return String(data[0].email).trim()
  }
  return ''
}

async function lookupEscalationRecipients(sb: DbClient, department: string, tier: 1 | 2 | 3): Promise<string[]> {
  const emails: string[] = []
  const { data: deptRow } = await sb.from('departments').select('head_email').eq('name', department).maybeSingle()
  if (deptRow?.head_email) {
    emails.push(String(deptRow.head_email).trim())
  }
  if (tier >= 2 || emails.length === 0) {
    const { data: adminRows } = await sb.from('users').select('email').eq('role', 'admin')
    for (const row of adminRows ?? []) {
      if (row?.email) emails.push(String(row.email).trim())
    }
  }
  return [...new Set(emails.filter(Boolean))]
}

export async function fetchCampusBootstrap(): Promise<CampusBootstrapResult> {
  const envStatus = getSupabaseEnvStatus()
  const sb = getSupabaseServer()

  if (!sb) {
    return {
      configured: false,
      missingEnv: envStatus.missing,
      schemaReady: false,
      emptyDatabase: true,
      users: [],
      departments: [],
      staff: [],
      categories: [],
      complaints: [],
      notifications: [],
      escalations: [],
    }
  }

  const [usersRes, deptsRes, staffRes, catsRes, complaintsRes, updatesRes, notifsRes, feedbackRes, escalationsRes] =
    await Promise.all([
      sb
        .from('users')
        .select('id, name, email, role, roll_no, program, department_name, title, is_principal')
        .order('created_at', { ascending: true }),
      sb.from('departments').select('*').order('name', { ascending: true }),
      sb.from('staff').select('*').order('name', { ascending: true }),
      sb.from('complaint_categories').select('*').order('name', { ascending: true }),
      sb.from('complaints').select('*').order('created_at', { ascending: false }),
      sb.from('complaint_updates').select('*').order('created_at', { ascending: true }),
      sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(60),
      sb.from('feedback').select('*'),
      sb.from('escalations').select('*').order('created_at', { ascending: false }),
    ])

  const firstError =
    usersRes.error ||
    deptsRes.error ||
    staffRes.error ||
    catsRes.error ||
    complaintsRes.error ||
    updatesRes.error ||
    notifsRes.error ||
    feedbackRes.error ||
    escalationsRes.error

  if (firstError) {
    return {
      configured: true,
      missingEnv: [],
      schemaReady: false,
      schemaError: firstError.message,
      emptyDatabase: true,
      users: [],
      departments: [],
      staff: [],
      categories: [],
      complaints: [],
      notifications: [],
      escalations: [],
    }
  }

  const users: Omit<UserAccount, 'passwordHash'>[] = (usersRes.data ?? []).map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role as UserRole,
    rollNo: u.roll_no ?? undefined,
    program: u.program ?? undefined,
    department: (u.department_name as DepartmentName) ?? undefined,
    title: u.title ?? undefined,
    isPrincipal: Boolean(u.is_principal),
  }))

  const departments: DepartmentConfig[] = (deptsRes.data ?? []).map((d) => ({
    id: d.id,
    name: d.name as DepartmentName,
    headName: d.head_name,
    headEmail: d.head_email,
    defaultSlaHours: Number(d.default_sla_hours),
    active: Boolean(d.active),
    description: d.description ?? '',
  }))

  const categories: CategoryConfig[] = (catsRes.data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    defaultDepartment: c.default_department as DepartmentName,
    defaultPriority: c.default_priority as Priority,
    active: Boolean(c.active),
  }))

  const updatesByComplaint = new Map<string, typeof updatesRes.data>()
  for (const row of updatesRes.data ?? []) {
    const arr = updatesByComplaint.get(row.complaint_id) ?? []
    arr.push(row)
    updatesByComplaint.set(row.complaint_id, arr)
  }

  const feedbackByComplaint = new Map<string, ComplaintFeedback>()
  for (const fb of feedbackRes.data ?? []) {
    feedbackByComplaint.set(fb.complaint_id, {
      staffRating: Number(fb.staff_rating),
      resolutionSatisfaction: fb.resolution_satisfaction as ComplaintFeedback['resolutionSatisfaction'],
      serviceQualityFeedback: fb.service_quality_feedback,
      submittedAt: formatTs(fb.created_at),
    })
  }

  const complaints: Complaint[] = (complaintsRes.data ?? []).map((c) => {
    const rawUpdates = updatesByComplaint.get(c.id) ?? []
    const timeline: TimelineEvent[] = rawUpdates
      .filter((u) => u.update_type === 'timeline')
      .map((u) => ({
        id: u.id,
        stage: u.stage as TimelineStage,
        label: u.label,
        detail: u.detail ?? undefined,
        actor: u.actor,
        at: u.done ? formatTs(u.created_at) : 'Pending',
        done: Boolean(u.done),
      }))

    const remarks: ComplaintRemark[] = rawUpdates
      .filter((u) => u.update_type !== 'timeline')
      .map((u) => ({
        id: u.id,
        author: u.actor,
        role: (u.actor_role as UserRole | 'system') ?? 'staff',
        type: (u.update_type === 'reopen' ? 'remark' : u.update_type) as ComplaintRemark['type'],
        text: u.detail || u.label,
        createdAt: formatTs(u.created_at),
      }))

    return {
      id: c.id,
      title: c.title,
      description: c.description,
      category: c.category,
      location: c.location,
      building: c.building,
      status: c.status as Status,
      priority: c.priority as Priority,
      department: c.department as DepartmentName,
      ownerId: c.owner_id ?? '',
      owner: c.owner_name,
      studentId: c.student_id ?? '',
      submittedBy: c.submitted_by,
      studentRollNo: c.student_roll_no,
      createdAt: formatTs(c.created_at),
      createdAtIso: c.created_at,
      slaHours: Number(c.sla_hours),
      estimatedResolutionText: c.estimated_resolution_text,
      hoursElapsed: Number(c.hours_elapsed),
      isEmergency: Boolean(c.is_emergency),
      emergencyKeywords: Array.isArray(c.emergency_keywords) ? c.emergency_keywords : [],
      safetyRisk: Boolean(c.safety_risk),
      language: c.language as Complaint['language'],
      voiceUsed: Boolean(c.voice_used),
      imageDataUrl: c.image_data_url ?? undefined,
      imageName: c.image_name ?? undefined,
      photoEvidenceReview: (c.photo_evidence_review as PhotoEvidenceReview | null) ?? undefined,
      acceptedByStaff: Boolean(c.accepted_by_staff),
      infoRequested: Boolean(c.info_requested),
      infoRequestPrompt: c.info_request_prompt ?? undefined,
      escalationTier: Number(c.escalation_tier) as EscalationTier,
      escalatedTo: c.escalated_to ?? undefined,
      verificationStatus: c.verification_status as Complaint['verificationStatus'],
      reopenCount: Number(c.reopen_count),
      reopenReason: c.reopen_reason ?? undefined,
      aiSummary: c.ai_summary ?? '',
      aiReasoning: c.ai_reasoning ?? '',
      aiConfidence: Number(c.ai_confidence ?? 0.92),
      similarReportsCount: Number(c.similar_reports_count ?? 0),
      estimatedImpactStudents: Number(c.estimated_impact_students ?? 6),
      selfHelp: Array.isArray(c.self_help) ? c.self_help : [],
      resolvedAt: c.resolved_at ? formatTs(c.resolved_at) : undefined,
      resolutionHours: c.resolution_hours != null ? Number(c.resolution_hours) : undefined,
      feedback: feedbackByComplaint.get(c.id),
      remarks,
      timeline,
    }
  })

  const staff: StaffMember[] = (staffRes.data ?? []).map((s) => {
    const deptResolved = complaints.filter((c) => c.department === s.department && c.status === 'resolved')
    const ownerResolved = deptResolved.filter((c) => c.ownerId === s.id || !c.ownerId)
    const scopedResolved = ownerResolved.length > 0 ? ownerResolved : deptResolved
    const resolvedCount = scopedResolved.length
    const avgResolutionHours =
      resolvedCount > 0
        ? Number(
            (
              scopedResolved.reduce((sum, c) => sum + (c.resolutionHours ?? 1), 0) / resolvedCount
            ).toFixed(1),
          )
        : 0
    const rated = scopedResolved.filter((c) => typeof c.feedback?.staffRating === 'number')
    const rating =
      rated.length > 0
        ? Number((rated.reduce((sum, c) => sum + (c.feedback?.staffRating ?? 0), 0) / rated.length).toFixed(1))
        : 0

    return {
      id: s.id,
      name: s.name,
      email: s.email,
      department: s.department as DepartmentName,
      designation: s.designation,
      active: Boolean(s.active),
      resolvedCount,
      avgResolutionHours,
      rating,
    }
  })

  const notifications: CampusNotification[] = (notifsRes.data ?? []).map((n) => ({
    id: n.id,
    recipientRole: n.recipient_role as CampusNotification['recipientRole'],
    recipientId: n.recipient_id ?? undefined,
    complaintId: n.complaint_id ?? '',
    title: n.title,
    message: n.message,
    kind: n.kind as CampusNotification['kind'],
    read: Boolean(n.read),
    createdAt: formatTs(n.created_at),
  }))

  const escalations: EscalationRecord[] = (escalationsRes.data ?? []).map((e) => ({
    id: e.id,
    complaintId: e.complaint_id,
    tier: Number(e.tier) as 1 | 2 | 3,
    escalatedTo: e.escalated_to,
    reason: e.reason,
    hoursElapsed: Number(e.hours_elapsed),
    resolved: Boolean(e.resolved),
    createdAt: formatTs(e.created_at),
  }))

  const emptyDatabase = departments.length === 0 && users.length === 0 && complaints.length === 0

  return {
    configured: true,
    missingEnv: [],
    schemaReady: true,
    emptyDatabase,
    users,
    departments,
    staff,
    categories,
    complaints,
    notifications,
    escalations,
  }
}

export async function seedSupabaseDatabase() {
  const sb = getSupabaseServer()
  if (!sb) throw new Error('Supabase is not configured in environment variables.')

  // 1. Departments (clean institutional configuration)
  const { error: deptErr } = await sb.from('departments').upsert(
    seedDepartments.map((d) => ({
      id: d.id,
      name: d.name,
      head_name: d.headName,
      head_email: d.headEmail,
      default_sla_hours: d.defaultSlaHours,
      active: d.active,
      description: d.description,
    })),
    { onConflict: 'id' },
  )
  if (deptErr) throw new Error(`Departments seed error: ${deptErr.message}`)

  // 2. Users (1 student + 6 department staff + 1 admin)
  const { error: userErr } = await sb.from('users').upsert(
    seedAccounts.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      password_hash: u.passwordHash,
      role: u.role,
      roll_no: u.rollNo ?? null,
      program: u.program ?? null,
      department_name: u.department ?? null,
      title: u.title ?? null,
      is_principal: Boolean(u.isPrincipal),
    })),
    { onConflict: 'id' },
  )
  if (userErr) throw new Error(`Users seed error: ${userErr.message}`)

  // 3. Department Staff Roster (starts with 0 resolved / clean metrics)
  const deptIdByName = new Map(seedDepartments.map((d) => [d.name, d.id]))
  const { error: staffErr } = await sb.from('staff').upsert(
    seedStaff.map((s) => ({
      id: s.id,
      user_id: seedAccounts.some((u) => u.id === s.id) ? s.id : null,
      name: s.name,
      email: s.email,
      department_id: deptIdByName.get(s.department) ?? null,
      department: s.department,
      designation: s.designation,
      active: s.active,
      resolved_count: s.resolvedCount,
      avg_resolution_hours: s.avgResolutionHours,
      rating: s.rating,
    })),
    { onConflict: 'id' },
  )
  if (staffErr) throw new Error(`Staff seed error: ${staffErr.message}`)

  // 4. Complaint Categories
  const { error: catErr } = await sb.from('complaint_categories').upsert(
    seedCategories.map((c) => ({
      id: c.id,
      name: c.name,
      default_department: c.defaultDepartment,
      default_priority: c.defaultPriority,
      active: c.active,
    })),
    { onConflict: 'id' },
  )
  if (catErr) throw new Error(`Categories seed error: ${catErr.message}`)
}

export async function authenticateSupabaseUser(identifier: string, password: string, expectedRole?: UserRole) {
  const sb = getSupabaseServer()
  if (!sb) throw new Error('Supabase is not configured.')

  const trimmed = identifier.trim()
  const lower = trimmed.toLowerCase()
  const upper = trimmed.toUpperCase()

  let { data, error } = await sb.from('users').select('*').eq('email', lower).maybeSingle()
  if (error) throw new Error(error.message)

  if (!data) {
    const byRoll = await sb.from('users').select('*').eq('roll_no', upper).maybeSingle()
    if (byRoll.error) throw new Error(byRoll.error.message)
    data = byRoll.data
  }

  if (!data) {
    const byId = await sb.from('users').select('*').eq('id', lower).maybeSingle()
    if (byId.error) throw new Error(byId.error.message)
    data = byId.data
  }

  if (!data) return { ok: false as const, error: 'Invalid ID/Email or password.' }

  // Match either Web Crypto SHA-256 or deterministic fallback hash
  const fallbackDigest = fallbackHash(`campusresolve_salt_2026:${password}`)
  const encoder = new TextEncoder()
  const digestBuf = await crypto.subtle.digest('SHA-256', encoder.encode(`campusresolve_salt_2026:${password}`))
  const shaDigest = Array.from(new Uint8Array(digestBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')

  if (data.password_hash !== fallbackDigest && data.password_hash !== shaDigest) {
    return { ok: false as const, error: 'Invalid ID/Email or password.' }
  }
  if (expectedRole && data.role !== expectedRole) {
    return { ok: false as const, error: `Access denied: this ID belongs to the ${String(data.role).toUpperCase()} portal.` }
  }

  return {
    ok: true as const,
    user: {
      id: data.id,
      name: data.name,
      email: data.email,
      role: data.role as UserRole,
      rollNo: data.roll_no ?? undefined,
      program: data.program ?? undefined,
      department: (data.department_name as DepartmentName) ?? undefined,
      title: data.title ?? undefined,
      isPrincipal: Boolean(data.is_principal),
    },
  }
}

export async function registerSupabaseStudent(input: {
  name: string
  email: string
  rollNo: string
  program: string
  password: string
}) {
  const sb = getSupabaseServer()
  if (!sb) throw new Error('Supabase is not configured.')

  const normalized = input.email.trim().toLowerCase()
  const { data: existing } = await sb.from('users').select('id').eq('email', normalized).maybeSingle()
  if (existing) {
    return { ok: false as const, error: 'An account with this email already exists.' }
  }

  const encoder = new TextEncoder()
  const digestBuf = await crypto.subtle.digest('SHA-256', encoder.encode(`campusresolve_salt_2026:${input.password}`))
  const shaDigest = Array.from(new Uint8Array(digestBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')

  const newUser = {
    id: `stu-${Date.now()}`,
    name: input.name.trim(),
    email: normalized,
    password_hash: shaDigest,
    role: 'student' as const,
    roll_no: input.rollNo.trim().toUpperCase(),
    program: input.program.trim(),
    is_principal: false,
  }

  const { error } = await sb.from('users').insert(newUser)
  if (error) return { ok: false as const, error: error.message }

  return {
    ok: true as const,
    user: {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      role: 'student' as const,
      rollNo: newUser.roll_no,
      program: newUser.program,
    },
  }
}

export async function createComplaintInSupabase(payload: {
  title: string
  description: string
  location: string
  building: string
  isEmergency: boolean
  voiceUsed?: boolean
  imageDataUrl?: string
  imageName?: string
  studentId: string
  studentName: string
  studentRollNo: string
  verifiedStaffOverride?: { id: string; name: string; email?: string; userId?: string | null }
  photoEvidenceReview?: PhotoEvidenceReview
  analysis: TriageAnalysis & { similarReportsCount?: number; estimatedImpactStudents?: number }
}) {
  const sb = getSupabaseServer()
  if (!sb) throw new Error('Supabase is not configured.')

  const { data: staffRows } = payload.verifiedStaffOverride
    ? { data: null }
    : await sb
        .from('staff')
        .select('id, user_id, name, email')
        .eq('department', payload.analysis.department)
        .eq('active', true)
        .order('name', { ascending: true })
        .limit(1)

  const { data: deptRow } = await sb
    .from('departments')
    .select('id')
    .eq('name', payload.analysis.department)
    .maybeSingle()

  const fallbackOwner = departmentDirectory[payload.analysis.department]
  const ownerId = payload.verifiedStaffOverride?.id ?? staffRows?.[0]?.id ?? fallbackOwner.ownerId
  const ownerName = payload.verifiedStaffOverride?.name ?? staffRows?.[0]?.name ?? payload.analysis.owner ?? fallbackOwner.owner
  const staffUserId = payload.verifiedStaffOverride?.userId ?? staffRows?.[0]?.user_id ?? null
  const staffEmail =
    payload.verifiedStaffOverride?.email ||
    (staffRows?.[0]?.email ? String(staffRows[0].email).trim() : '') ||
    (await lookupStaffEmail(sb, ownerId))
  const studentEmail = await lookupUserEmail(sb, payload.studentId)

  const ticketId = `CR-${Math.floor(2510 + (Date.now() % 7400))}`
  const isEmergency = payload.isEmergency || payload.analysis.isEmergency

  const { error: compErr } = await sb.from('complaints').insert({
    id: ticketId,
    title: payload.title,
    description: payload.description || payload.title,
    category: payload.analysis.category,
    location: payload.location,
    building: payload.building,
    status: 'assigned',
    priority: payload.analysis.priority,
    department_id: deptRow?.id ?? null,
    department: payload.analysis.department,
    owner_id: ownerId,
    owner_name: ownerName,
    student_id: payload.studentId,
    submitted_by: payload.studentName,
    student_roll_no: payload.studentRollNo,
    sla_hours: payload.analysis.slaHours,
    estimated_resolution_text: payload.analysis.estimatedResolutionText,
    hours_elapsed: 0,
    is_emergency: isEmergency,
    emergency_keywords: payload.analysis.emergencyKeywords,
    safety_risk: payload.analysis.safetyRisk,
    language: payload.analysis.detectedLanguage,
    voice_used: Boolean(payload.voiceUsed),
    image_data_url: payload.imageDataUrl ?? null,
    image_name: payload.imageName ?? null,
    photo_evidence_review: payload.photoEvidenceReview ?? null,
    accepted_by_staff: false,
    info_requested: false,
    escalation_tier: 0,
    verification_status: 'pending',
    reopen_count: 0,
    ai_summary: payload.analysis.summary,
    ai_reasoning: payload.analysis.reasoning,
    ai_confidence: payload.analysis.confidence ?? 0.92,
    similar_reports_count: payload.analysis.similarReportsCount ?? 0,
    estimated_impact_students: payload.analysis.estimatedImpactStudents ?? (isEmergency ? 25 : 8),
    self_help: payload.analysis.selfHelp,
  })
  if (compErr) throw new Error(compErr.message)

  const timelineRows = [
    {
      id: `${ticketId}-tl-1`,
      complaint_id: ticketId,
      stage: 'submitted',
      label: payload.voiceUsed ? 'Submitted (Voice + Text)' : 'Submitted',
      detail: `Reported by ${payload.studentName}${isEmergency ? ' · Emergency Flag' : ''}`,
      actor: payload.studentName,
      actor_role: 'student',
      update_type: 'timeline',
      done: true,
    },
    {
      id: `${ticketId}-tl-2`,
      complaint_id: ticketId,
      stage: 'under_review',
      label: 'Under Review (Resolvex Campus Intelligence Engine)',
      detail: payload.analysis.reasoning,
      actor: 'Resolvex Campus Intelligence Engine',
      actor_role: 'system',
      update_type: 'timeline',
      done: true,
    },
    {
      id: `${ticketId}-tl-3`,
      complaint_id: ticketId,
      stage: 'assigned',
      label: `Assigned to ${ownerName}`,
      detail: `${payload.analysis.department} · SLA ${payload.analysis.slaHours}h`,
      actor: ownerName,
      actor_role: 'staff',
      update_type: 'timeline',
      done: true,
    },
    {
      id: `${ticketId}-tl-4`,
      complaint_id: ticketId,
      stage: 'in_progress',
      label: 'In Progress',
      detail: 'Awaiting staff dispatch',
      actor: ownerName,
      actor_role: 'staff',
      update_type: 'timeline',
      done: false,
    },
    {
      id: `${ticketId}-tl-5`,
      complaint_id: ticketId,
      stage: 'resolved',
      label: 'Resolved',
      detail: `Estimated ${payload.analysis.estimatedResolutionText}`,
      actor: ownerName,
      actor_role: 'staff',
      update_type: 'timeline',
      done: false,
    },
  ]

  await sb.from('complaint_updates').insert(timelineRows)

  const notifs = [
    {
      id: `n-${Date.now()}-1`,
      recipient_role: 'student',
      recipient_id: payload.studentId,
      complaint_id: ticketId,
      title: `Routed to ${payload.analysis.department} · ${ticketId}`,
      message: `Assigned to ${ownerName}. Estimated resolution: ${payload.analysis.estimatedResolutionText}.`,
      kind: 'assignment',
      read: false,
    },
    {
      id: `n-${Date.now()}-2`,
      recipient_role: 'staff',
      recipient_id: staffUserId,
      complaint_id: ticketId,
      title: `${isEmergency ? 'EMERGENCY ' : ''}${payload.analysis.priority.toUpperCase()} Ticket · ${ticketId}`,
      message: `${payload.title} (${payload.location}) routed to ${payload.analysis.department} · Assigned to ${ownerName}.`,
      kind: isEmergency ? 'emergency' : 'assignment',
      read: false,
    },
  ]

  if (isEmergency || payload.analysis.priority === 'critical') {
    notifs.push({
      id: `n-${Date.now()}-3`,
      recipient_role: 'admin',
      recipient_id: null,
      complaint_id: ticketId,
      title: `Emergency Alert · ${ticketId}`,
      message: `${payload.title} at ${payload.location} flagged CRITICAL.`,
      kind: 'emergency',
      read: false,
    })
  }

  await sb.from('notifications').insert(notifs)

  const assignedEmail = await sendComplaintAssignedEmail({
    staffEmail,
    staffName: ownerName,
    complaintId: ticketId,
    title: payload.title,
    description: payload.description || payload.title,
    category: payload.analysis.category,
    priority: payload.analysis.priority,
    department: payload.analysis.department,
    location: payload.location,
    eta: payload.analysis.estimatedResolutionText,
    studentName: payload.studentName,
    studentRollNo: payload.studentRollNo,
    studentEmail,
  })

  return { id: ticketId, emailNotifications: [assignedEmail] }
}

export async function runCampusActionInSupabase(action: string, payload: Record<string, unknown>) {
  const sb = getSupabaseServer()
  if (!sb) throw new Error('Supabase is not configured.')

  const now = new Date().toISOString()

  switch (action) {
    case 'accept_complaint': {
      const id = String(payload.complaintId)
      const staffName = String(payload.staffName || 'Department Staff')
      const { data: comp } = await sb.from('complaints').select('*').eq('id', id).single()
      if (!comp) throw new Error('Complaint not found')
      const nextStatus = comp.status === 'submitted' || comp.status === 'under_review' ? 'assigned' : comp.status
      await sb.from('complaints').update({ accepted_by_staff: true, status: nextStatus, owner_name: staffName }).eq('id', id)
      await sb
        .from('complaint_updates')
        .update({ done: true, label: `Assigned & Accepted by ${staffName}`, created_at: now })
        .eq('complaint_id', id)
        .eq('stage', 'assigned')
        .eq('update_type', 'timeline')
      await sb.from('complaint_updates').insert({
        id: `upd-${Date.now()}`,
        complaint_id: id,
        stage: nextStatus,
        label: 'Ticket accepted',
        detail: 'Ticket accepted and scheduled for on-site inspection.',
        actor: staffName,
        actor_role: 'staff',
        update_type: 'remark',
        done: true,
      })
      await sb.from('notifications').insert({
        id: `n-${Date.now()}`,
        recipient_role: 'student',
        recipient_id: comp.student_id,
        complaint_id: id,
        title: `Ticket Accepted · ${id}`,
        message: `${staffName} (${comp.department}) accepted your complaint and scheduled work.`,
        kind: 'assignment',
        read: false,
      })
      const studentEmail = await lookupUserEmail(sb, comp.student_id)
      const emailResult = await sendStatusUpdatedEmail({
        studentEmail,
        studentName: String(comp.submitted_by || 'Student'),
        complaintId: id,
        title: String(comp.title),
        status: nextStatus as Status,
        priority: comp.priority as Priority,
        department: String(comp.department),
        ownerName: staffName,
        updatedBy: staffName,
        note: 'Ticket accepted and scheduled for on-site inspection.',
      })
      return { ok: true, emailNotifications: [emailResult] }
    }

    case 'update_status': {
      const id = String(payload.complaintId)
      const nextStatus = String(payload.nextStatus) as Status
      const staffName = String(payload.staffName || 'Department Staff')
      const note = typeof payload.note === 'string' ? payload.note.trim() : ''
      const { data: comp } = await sb.from('complaints').select('*').eq('id', id).single()
      if (!comp) throw new Error('Complaint not found')

      if (nextStatus === 'resolved' && comp.status === 'resolved') {
        const skippedResult: EmailDispatchResult = {
          event: 'complaint_resolved',
          sent: false,
          skipped: true,
          reason: 'Complaint is already resolved; duplicate resolution email skipped.',
          to: [],
          subject: `Your complaint ${id} was marked resolved`,
        }
        console.warn(`[ResolveX Mailer] Skipped (complaint_resolved) for ${id}: ${skippedResult.reason}`)
        return { ok: true, emailNotifications: [skippedResult] }
      }

      const stageOrder: Status[] = ['submitted', 'under_review', 'assigned', 'in_progress', 'resolved']
      const nextIndex = stageOrder.indexOf(nextStatus)

      if (nextStatus === 'resolved') {
        const { data: transitioned } = await sb
          .from('complaints')
          .update({
            status: nextStatus,
            accepted_by_staff: true,
            verification_status: 'pending',
            resolved_at: now,
            resolution_hours: Math.max(1, Math.round(Number(comp.hours_elapsed) || 2)),
            escalation_tier: 0,
          })
          .eq('id', id)
          .neq('status', 'resolved')
          .select('id')
          .maybeSingle()

        if (!transitioned?.id) {
          const skippedResult: EmailDispatchResult = {
            event: 'complaint_resolved',
            sent: false,
            skipped: true,
            reason: 'Concurrent resolve request skipped; ticket was already marked resolved.',
            to: [],
            subject: `Your complaint ${id} was marked resolved`,
          }
          console.warn(`[ResolveX Mailer] Skipped (complaint_resolved) for ${id}: ${skippedResult.reason}`)
          return { ok: true, emailNotifications: [skippedResult] }
        }
      } else {
        await sb
          .from('complaints')
          .update({
            status: nextStatus,
            accepted_by_staff: nextIndex >= 2 ? true : comp.accepted_by_staff,
            verification_status: comp.verification_status,
            resolved_at: comp.resolved_at,
            resolution_hours: comp.resolution_hours,
            escalation_tier: comp.escalation_tier,
          })
          .eq('id', id)
      }

      for (let i = 0; i < stageOrder.length; i++) {
        const st = stageOrder[i]
        if (i <= nextIndex) {
          await sb
            .from('complaint_updates')
            .update({
              done: true,
              created_at: now,
              ...(i === nextIndex
                ? {
                    label:
                      nextStatus === 'resolved'
                        ? 'Resolved · Awaiting Student Confirmation'
                        : nextStatus === 'in_progress'
                          ? 'In Progress'
                          : nextStatus === 'under_review'
                            ? 'Under Review'
                            : 'Assigned',
                    ...(note ? { detail: note } : {}),
                  }
                : {}),
            })
            .eq('complaint_id', id)
            .eq('stage', st)
            .eq('update_type', 'timeline')
        }
      }

      if (note) {
        await sb.from('complaint_updates').insert({
          id: `upd-${Date.now()}`,
          complaint_id: id,
          stage: nextStatus,
          label: note,
          detail: note,
          actor: staffName,
          actor_role: 'staff',
          update_type: nextStatus === 'resolved' ? 'resolution' : 'remark',
          done: true,
        })
      }

      await sb.from('notifications').insert({
        id: `n-${Date.now()}`,
        recipient_role: 'student',
        recipient_id: comp.student_id,
        complaint_id: id,
        title:
          nextStatus === 'resolved'
            ? `Confirm Resolution · ${id}`
            : `Status Updated to ${nextStatus.replace('_', ' ').toUpperCase()} · ${id}`,
        message:
          nextStatus === 'resolved'
            ? `${staffName} marked "${comp.title}" resolved. Confirm solved or reopen if unresolved.`
            : `${staffName} moved "${comp.title}" to ${nextStatus.replace('_', ' ')}.`,
        kind: nextStatus === 'resolved' ? 'resolution' : 'progress',
        read: false,
      })

      const studentEmail = await lookupUserEmail(sb, comp.student_id)
      const emailResult =
        nextStatus === 'resolved'
          ? await sendComplaintResolvedEmail({
              studentEmail,
              studentName: String(comp.submitted_by || 'Student'),
              complaintId: id,
              title: String(comp.title),
              priority: comp.priority as Priority,
              department: String(comp.department),
              resolvedBy: staffName,
              resolutionSummary:
                note ||
                String(comp.ai_summary || '') ||
                `${staffName} resolved this issue. Please verify the work and share your rating.`,
            })
          : await sendStatusUpdatedEmail({
              studentEmail,
              studentName: String(comp.submitted_by || 'Student'),
              complaintId: id,
              title: String(comp.title),
              status: nextStatus,
              priority: comp.priority as Priority,
              department: String(comp.department),
              ownerName: String(comp.owner_name || staffName),
              updatedBy: staffName,
              note,
            })

      return { ok: true, emailNotifications: [emailResult] }
    }

    case 'add_remark': {
      const id = String(payload.complaintId)
      const author = String(payload.author)
      const role = String(payload.role) as UserRole
      const text = String(payload.text).trim()
      const { data: comp } = await sb.from('complaints').select('student_id, status').eq('id', id).single()
      if (!comp || !text) return { ok: true }
      await sb.from('complaint_updates').insert({
        id: `upd-${Date.now()}`,
        complaint_id: id,
        stage: comp.status,
        label: text,
        detail: text,
        actor: author,
        actor_role: role,
        update_type: 'remark',
        done: true,
      })
      await sb.from('notifications').insert({
        id: `n-${Date.now()}`,
        recipient_role: role === 'student' ? 'staff' : 'student',
        recipient_id: role === 'student' ? null : comp.student_id,
        complaint_id: id,
        title: `New Remark on ${id}`,
        message: `${author}: "${text}"`,
        kind: 'progress',
        read: false,
      })
      return { ok: true }
    }

    case 'request_info': {
      const id = String(payload.complaintId)
      const staffName = String(payload.staffName)
      const question = String(payload.question).trim()
      const { data: comp } = await sb.from('complaints').select('student_id, status').eq('id', id).single()
      if (!comp || !question) return { ok: true }
      await sb.from('complaints').update({ info_requested: true, info_request_prompt: question }).eq('id', id)
      await sb.from('complaint_updates').insert({
        id: `upd-${Date.now()}`,
        complaint_id: id,
        stage: comp.status,
        label: `Requested additional info: ${question}`,
        detail: `Requested additional info: ${question}`,
        actor: staffName,
        actor_role: 'staff',
        update_type: 'info_request',
        done: true,
      })
      await sb.from('notifications').insert({
        id: `n-${Date.now()}`,
        recipient_role: 'student',
        recipient_id: comp.student_id,
        complaint_id: id,
        title: `Action Needed: Info Requested · ${id}`,
        message: `${staffName} asked: "${question}"`,
        kind: 'info_request',
        read: false,
      })
      return { ok: true }
    }

    case 'reply_info': {
      const id = String(payload.complaintId)
      const studentName = String(payload.studentName)
      const replyText = String(payload.replyText).trim()
      const { data: comp } = await sb.from('complaints').select('status').eq('id', id).single()
      if (!comp || !replyText) return { ok: true }
      await sb.from('complaints').update({ info_requested: false, info_request_prompt: null }).eq('id', id)
      await sb.from('complaint_updates').insert({
        id: `upd-${Date.now()}`,
        complaint_id: id,
        stage: comp.status,
        label: replyText,
        detail: replyText,
        actor: studentName,
        actor_role: 'student',
        update_type: 'student_reply',
        done: true,
      })
      await sb.from('notifications').insert({
        id: `n-${Date.now()}`,
        recipient_role: 'staff',
        recipient_id: null,
        complaint_id: id,
        title: `Student Replied · ${id}`,
        message: `${studentName}: "${replyText}"`,
        kind: 'progress',
        read: false,
      })
      return { ok: true }
    }

    case 'confirm_resolved': {
      const id = String(payload.complaintId)
      const { data: comp } = await sb.from('complaints').select('submitted_by, title').eq('id', id).single()
      if (!comp) throw new Error('Complaint not found')
      await sb.from('complaints').update({ status: 'resolved', verification_status: 'confirmed' }).eq('id', id)
      await sb
        .from('complaint_updates')
        .update({ done: true, label: 'Resolved & Verified by Student', created_at: now })
        .eq('complaint_id', id)
        .eq('stage', 'resolved')
        .eq('update_type', 'timeline')
      await sb.from('notifications').insert({
        id: `n-${Date.now()}`,
        recipient_role: 'staff',
        recipient_id: null,
        complaint_id: id,
        title: `Ticket Closed & Verified · ${id}`,
        message: `${comp.submitted_by} confirmed "${comp.title}" is resolved.`,
        kind: 'resolution',
        read: false,
      })
      return { ok: true }
    }

    case 'reopen_complaint': {
      const id = String(payload.complaintId || '').trim()
      const studentId = String(payload.studentId || '').trim()
      const reason = String(payload.reason || '').trim()
      if (!id || !studentId || reason.length < 3) {
        const err = new Error('Complaint ID, student session, and reopen reason are required.') as Error & {
          status?: number
          code?: string
        }
        err.status = 400
        err.code = 'INVALID_REQUEST'
        throw err
      }

      const { data: comp } = await sb
        .from('complaints')
        .select('id, student_id, status, verification_status, reopen_count')
        .eq('id', id)
        .maybeSingle()

      if (!comp) {
        const err = new Error('Complaint not found.') as Error & { status?: number; code?: string }
        err.status = 404
        err.code = 'NOT_FOUND'
        throw err
      }
      if (comp.student_id !== studentId) {
        const err = new Error('You can only reopen your own complaints.') as Error & { status?: number; code?: string }
        err.status = 403
        err.code = 'FORBIDDEN'
        throw err
      }
      if (comp.status !== 'resolved' || comp.verification_status !== 'pending') {
        const err = new Error(
          'This complaint can no longer be reopened because it is not resolved and awaiting verification.',
        ) as Error & { status?: number; code?: string }
        err.status = 409
        err.code = 'REOPEN_CONFLICT'
        throw err
      }

      // Atomic conditional write prevents concurrent requests from reopening the same ticket twice.
      const { data: updated, error: updateErr } = await sb
        .from('complaints')
        .update({
          status: 'assigned',
          verification_status: 'reopened',
          reopen_count: Number(comp.reopen_count ?? 0) + 1,
          reopen_reason: reason,
        })
        .eq('id', id)
        .eq('student_id', studentId)
        .eq('status', 'resolved')
        .eq('verification_status', 'pending')
        .select('id, title, department, submitted_by')
        .maybeSingle()

      if (updateErr) throw new Error(updateErr.message)
      if (!updated) {
        const err = new Error(
          'This complaint was already updated or reopened. Refresh to see the latest status.',
        ) as Error & { status?: number; code?: string }
        err.status = 409
        err.code = 'REOPEN_CONFLICT'
        throw err
      }

      await sb
        .from('complaint_updates')
        .update({ done: false })
        .eq('complaint_id', id)
        .in('stage', ['in_progress', 'resolved'])
        .eq('update_type', 'timeline')
      await sb.from('complaint_updates').insert({
        id: `upd-${Date.now()}`,
        complaint_id: id,
        stage: 'assigned',
        label: `Reopened by student: ${reason}`,
        detail: `Reopened by student: ${reason}`,
        actor: updated.submitted_by,
        actor_role: 'student',
        update_type: 'reopen',
        done: true,
      })
      await sb.from('notifications').insert([
        {
          id: `n-${Date.now()}-1`,
          recipient_role: 'staff',
          recipient_id: null,
          complaint_id: id,
          title: `Complaint Reopened · ${id}`,
          message: `${updated.submitted_by} reopened "${updated.title}": ${reason}`,
          kind: 'reopen',
          read: false,
        },
        {
          id: `n-${Date.now()}-2`,
          recipient_role: 'admin',
          recipient_id: null,
          complaint_id: id,
          title: `Reopened Ticket Alert · ${id}`,
          message: `${id} (${updated.department}) reopened: ${reason}`,
          kind: 'reopen',
          read: false,
        },
      ])
      return { ok: true }
    }

    case 'submit_feedback': {
      const id = String(payload.complaintId)
      const staffRating = Number(payload.staffRating)
      const resolutionSatisfaction = String(payload.resolutionSatisfaction)
      const serviceQualityFeedback = String(payload.serviceQualityFeedback || 'Satisfactory resolution.')
      const { data: comp } = await sb.from('complaints').select('*').eq('id', id).single()
      if (!comp) throw new Error('Complaint not found')

      await sb.from('feedback').upsert(
        {
          id: `fb-${id}`,
          complaint_id: id,
          student_id: comp.student_id,
          staff_id: comp.owner_id,
          staff_rating: staffRating,
          resolution_satisfaction: resolutionSatisfaction,
          service_quality_feedback: serviceQualityFeedback,
        },
        { onConflict: 'complaint_id' },
      )
      await sb.from('complaints').update({ verification_status: 'confirmed' }).eq('id', id)
      await sb.from('notifications').insert({
        id: `n-${Date.now()}`,
        recipient_role: 'staff',
        recipient_id: null,
        complaint_id: id,
        title: `Feedback Received (${staffRating}★) · ${id}`,
        message: `${comp.submitted_by} rated ${comp.owner_name} ${staffRating}/5 (${resolutionSatisfaction}).`,
        kind: 'feedback',
        read: false,
      })
      return { ok: true }
    }

    case 'reassign_complaint': {
      const id = String(payload.complaintId)
      const department = String(payload.department) as DepartmentName
      const ownerId = String(payload.ownerId)
      const ownerName = String(payload.ownerName)
      const { data: comp } = await sb.from('complaints').select('*').eq('id', id).single()
      if (!comp) throw new Error('Complaint not found')
      const { data: deptRow } = await sb.from('departments').select('id').eq('name', department).maybeSingle()
      const nextStatus = comp.status === 'submitted' || comp.status === 'under_review' ? 'assigned' : comp.status

      await sb
        .from('complaints')
        .update({
          department,
          department_id: deptRow?.id ?? null,
          owner_id: ownerId,
          owner_name: ownerName,
          status: nextStatus,
        })
        .eq('id', id)
      await sb.from('complaint_updates').insert({
        id: `upd-${Date.now()}`,
        complaint_id: id,
        stage: nextStatus,
        label: `Reassigned to ${department} (${ownerName})`,
        detail: `Admin reassigned ticket to ${department} (${ownerName}).`,
        actor: 'Admin / Principal Office',
        actor_role: 'admin',
        update_type: 'remark',
        done: true,
      })
      await sb.from('notifications').insert({
        id: `n-${Date.now()}`,
        recipient_role: 'staff',
        recipient_id: null,
        complaint_id: id,
        title: `Reassigned Ticket · ${id}`,
        message: `Admin reassigned ${id} to ${department} (${ownerName}).`,
        kind: 'assignment',
        read: false,
      })

      const [staffEmail, studentEmail] = await Promise.all([
        lookupStaffEmail(sb, ownerId, department),
        lookupUserEmail(sb, comp.student_id),
      ])
      const emailNotifications = await Promise.all([
        sendComplaintAssignedEmail({
          staffEmail,
          staffName: ownerName,
          complaintId: id,
          title: String(comp.title),
          description: String(comp.description || comp.title),
          category: String(comp.category || 'Campus Support'),
          priority: comp.priority as Priority,
          department,
          location: String(comp.location || 'Campus'),
          eta: String(comp.estimated_resolution_text || 'Within SLA'),
          studentName: String(comp.submitted_by || 'Student'),
          studentRollNo: String(comp.student_roll_no || 'STUDENT'),
          studentEmail,
        }),
        sendStatusUpdatedEmail({
          studentEmail,
          studentName: String(comp.submitted_by || 'Student'),
          complaintId: id,
          title: String(comp.title),
          status: nextStatus as Status,
          priority: comp.priority as Priority,
          department,
          ownerName,
          updatedBy: 'Admin / Principal Office',
          note: `Reassigned to ${department} (${ownerName}).`,
        }),
      ])

      return { ok: true, emailNotifications }
    }

    case 'escalate_complaint': {
      const id = String(payload.complaintId)
      const targetTier = Number(payload.targetTier) as 1 | 2 | 3
      const reason = String(payload.reason || 'SLA escalation triggered')
      const targetMap: Record<1 | 2 | 3, { roleLabel: string; minHours: number }> = {
        1: { roleLabel: 'Department Head', minHours: 25 },
        2: { roleLabel: 'Administrative Officer', minHours: 49 },
        3: { roleLabel: 'Principal Office', minHours: 73 },
      }
      const meta = targetMap[targetTier]
      const { data: comp } = await sb.from('complaints').select('*').eq('id', id).single()
      if (!comp) throw new Error('Complaint not found')
      const hoursElapsed = Math.max(Number(comp.hours_elapsed), meta.minHours)

      await sb
        .from('complaints')
        .update({ escalation_tier: targetTier, escalated_to: meta.roleLabel, hours_elapsed: hoursElapsed })
        .eq('id', id)
      await sb.from('escalations').insert({
        id: `esc-${id}-${Date.now()}`,
        complaint_id: id,
        tier: targetTier,
        escalated_to: meta.roleLabel,
        reason,
        hours_elapsed: hoursElapsed,
        resolved: false,
      })
      await sb.from('complaint_updates').insert({
        id: `upd-${Date.now()}`,
        complaint_id: id,
        stage: comp.status,
        label: `${targetTier * 24}h Escalation → ${meta.roleLabel}`,
        detail: `${targetTier * 24}h Escalation → ${meta.roleLabel}. ${reason}`,
        actor: 'Accountability Escalation Engine',
        actor_role: 'system',
        update_type: 'escalation',
        done: true,
      })
      await sb.from('notifications').insert({
        id: `n-${Date.now()}`,
        recipient_role: 'admin',
        recipient_id: null,
        complaint_id: id,
        title: `Escalated to ${meta.roleLabel} · ${id}`,
        message: `"${comp.title}" (${comp.department}) escalated under ${targetTier * 24}h SLA policy.`,
        kind: 'escalation',
        read: false,
      })
      const recipientEmails = await lookupEscalationRecipients(sb, String(comp.department), targetTier)
      const emailResult = await sendComplaintEscalatedEmail({
        recipientEmails,
        complaintId: id,
        title: String(comp.title),
        priority: comp.priority as Priority,
        department: String(comp.department),
        location: String(comp.location || 'Campus'),
        tier: targetTier,
        escalatedTo: meta.roleLabel,
        reason,
        hoursElapsed,
        currentOwner: String(comp.owner_name || comp.department),
        studentName: String(comp.submitted_by || 'Student'),
        studentRollNo: String(comp.student_roll_no || 'STUDENT'),
      })
      return { ok: true, emailNotifications: [emailResult] }
    }

    case 'run_escalation_sweep': {
      const { data: openList } = await sb.from('complaints').select('*').neq('status', 'resolved')
      let escalatedCount = 0
      const emailNotifications: EmailDispatchResult[] = []
      for (const comp of openList ?? []) {
        const bumped = Number(comp.hours_elapsed) + 24
        const computed = computeEscalationTier(bumped, comp.status as Status)
        if (computed.tier > Number(comp.escalation_tier)) {
          escalatedCount += 1
          await sb
            .from('complaints')
            .update({ hours_elapsed: bumped, escalation_tier: computed.tier, escalated_to: computed.escalatedTo ?? null })
            .eq('id', comp.id)
          await sb.from('escalations').insert({
            id: `esc-${comp.id}-${Date.now()}`,
            complaint_id: comp.id,
            tier: computed.tier,
            escalated_to: computed.escalatedTo ?? 'Department Head',
            reason: `Auto SLA sweep: ${bumped}h elapsed`,
            hours_elapsed: bumped,
            resolved: false,
          })
          await sb.from('complaint_updates').insert({
            id: `upd-${Date.now()}-${comp.id}`,
            complaint_id: comp.id,
            stage: comp.status,
            label: `Auto-Escalation (${computed.tier * 24}h)`,
            detail: `SLA sweep: ${bumped}h elapsed → Escalated to ${computed.escalatedTo}.`,
            actor: 'Accountability Escalation Engine',
            actor_role: 'system',
            update_type: 'escalation',
            done: true,
          })
          const tierNum = computed.tier as 1 | 2 | 3
          const recipientEmails = await lookupEscalationRecipients(sb, String(comp.department), tierNum)
          const res = await sendComplaintEscalatedEmail({
            recipientEmails,
            complaintId: String(comp.id),
            title: String(comp.title),
            priority: comp.priority as Priority,
            department: String(comp.department),
            location: String(comp.location || 'Campus'),
            tier: tierNum,
            escalatedTo: computed.escalatedTo ?? 'Department Head',
            reason: `Auto SLA sweep: ${bumped}h elapsed`,
            hoursElapsed: bumped,
            currentOwner: String(comp.owner_name || comp.department),
            studentName: String(comp.submitted_by || 'Student'),
            studentRollNo: String(comp.student_roll_no || 'STUDENT'),
          })
          emailNotifications.push(res)
        } else {
          await sb.from('complaints').update({ hours_elapsed: bumped }).eq('id', comp.id)
        }
      }
      return { ok: true, escalatedCount, emailNotifications }
    }

    case 'mark_notification_read': {
      await sb.from('notifications').update({ read: true }).eq('id', String(payload.id))
      return { ok: true }
    }

    case 'mark_all_notifications_read': {
      const role = String(payload.role)
      await sb.from('notifications').update({ read: true }).in('recipient_role', [role, 'all'])
      return { ok: true }
    }

    case 'add_department': {
      await sb.from('departments').insert({
        id: `dept-${Date.now()}`,
        name: String(payload.name),
        head_name: String(payload.headName),
        head_email: String(payload.headEmail),
        default_sla_hours: Number(payload.defaultSlaHours || 24),
        active: true,
        description: String(payload.description || 'Campus operations department'),
      })
      return { ok: true }
    }

    case 'toggle_department': {
      const { data } = await sb.from('departments').select('active').eq('id', String(payload.id)).single()
      if (data) await sb.from('departments').update({ active: !data.active }).eq('id', String(payload.id))
      return { ok: true }
    }

    case 'add_staff': {
      const dept = String(payload.department)
      const { data: deptRow } = await sb.from('departments').select('id').eq('name', dept).maybeSingle()
      await sb.from('staff').insert({
        id: `staff-${Date.now()}`,
        name: String(payload.name),
        email: String(payload.email),
        department_id: deptRow?.id ?? null,
        department: dept,
        designation: String(payload.designation || 'Field Specialist'),
        active: true,
        resolved_count: 0,
        avg_resolution_hours: 0,
        rating: 0,
      })
      return { ok: true }
    }

    case 'toggle_staff': {
      const { data } = await sb.from('staff').select('active').eq('id', String(payload.id)).single()
      if (data) await sb.from('staff').update({ active: !data.active }).eq('id', String(payload.id))
      return { ok: true }
    }

    case 'add_category': {
      await sb.from('complaint_categories').insert({
        id: `cat-${Date.now()}`,
        name: String(payload.name),
        default_department: String(payload.defaultDepartment),
        default_priority: String(payload.defaultPriority),
        active: true,
      })
      return { ok: true }
    }

    case 'toggle_category': {
      const { data } = await sb.from('complaint_categories').select('active').eq('id', String(payload.id)).single()
      if (data) await sb.from('complaint_categories').update({ active: !data.active }).eq('id', String(payload.id))
      return { ok: true }
    }

    default:
      throw new Error(`Unknown campus action: ${action}`)
  }
}

// Keep unused import check happy if needed
void formatNowLabel

export async function getSimilarComplaintContextFromSupabase(query: {
  department?: string
  building?: string
  keywords?: string[]
}): Promise<{ count: number; summary: string }> {
  const sb = getSupabaseServer()
  if (!sb) {
    return {
      count: 0,
      summary: 'No live historical comparison available yet.',
    }
  }

  try {
    const { data, error } = await sb
      .from('complaints')
      .select('id, title, category, department, building, status')
      .order('created_at', { ascending: false })
      .limit(40)

    if (error || !data) {
      return { count: 0, summary: 'No prior similar campus reports found.' }
    }

    const deptMatches = query.department ? data.filter((r) => r.department === query.department) : data
    const bldgMatches = query.building
      ? data.filter((r) => r.building?.toLowerCase().includes(query.building!.toLowerCase()))
      : []

    const count = Math.max(deptMatches.length, bldgMatches.length)
    if (count === 0) {
      return { count: 0, summary: 'First reported issue of this pattern in active campus records.' }
    }

    const sampleTitle = (bldgMatches[0] ?? deptMatches[0])?.title
    return {
      count,
      summary: `${deptMatches.length} prior ${query.department ?? 'campus'} issue(s) recorded (${bldgMatches.length} in ${query.building || 'campus blocks'}). Recent pattern: "${sampleTitle}".`,
    }
  } catch {
    return { count: 0, summary: 'Historical complaint lookup unavailable.' }
  }
}

export interface VoiceSessionInput {
  sessionId: string
  complaintId?: string | null
  studentId?: string | null
  voiceTranscript: string
  conversationHistory: { speaker: string; text: string }[]
  aiAnalysis: Record<string, unknown>
  generatedTicket: Record<string, unknown>
  userConfirmationStatus: 'pending_review' | 'confirmed' | 'cancelled'
  engine: string
}

export async function saveVoiceSessionInSupabase(input: VoiceSessionInput): Promise<{
  ok: boolean
  storedTable: 'voice_sessions' | 'complaint_updates_fallback'
  migrationNeeded?: boolean
  error?: string
}> {
  const sb = getSupabaseServer()
  if (!sb) {
    return { ok: false, storedTable: 'complaint_updates_fallback', error: 'Supabase not configured.' }
  }

  const { error } = await sb.from('voice_sessions').upsert({
    id: input.sessionId,
    complaint_id: input.complaintId ?? null,
    student_id: input.studentId ?? null,
    voice_transcript: input.voiceTranscript,
    conversation_history: input.conversationHistory,
    ai_analysis: input.aiAnalysis,
    generated_ticket: input.generatedTicket,
    user_confirmation_status: input.userConfirmationStatus,
    engine: input.engine,
  })

  if (!error) {
    return { ok: true, storedTable: 'voice_sessions', migrationNeeded: false }
  }

  // Graceful fallback if SQL Editor hasn't created voice_sessions yet: log structured metadata on complaint_updates when complaintId exists
  const isMissingTable =
    error.code === 'PGRST205' ||
    error.code === '42P01' ||
    error.message.toLowerCase().includes('voice_sessions')

  if (isMissingTable && input.complaintId) {
    await sb.from('complaint_updates').insert({
      id: `vupd-${Date.now()}`,
      complaint_id: input.complaintId,
      stage: 'submitted',
      label: `Voice Session (${input.userConfirmationStatus})`,
      detail: `Transcript: ${input.voiceTranscript.slice(0, 280)} | Engine: ${input.engine} | Turns: ${input.conversationHistory.length}`,
      actor: 'Resolvex Voice Operator',
      actor_role: 'system',
      update_type: 'remark',
      done: true,
    })
    return {
      ok: true,
      storedTable: 'complaint_updates_fallback',
      migrationNeeded: true,
    }
  }

  return {
    ok: false,
    storedTable: 'complaint_updates_fallback',
    migrationNeeded: isMissingTable,
    error: error.message,
  }
}
