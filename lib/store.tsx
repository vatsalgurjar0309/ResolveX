'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { ApiActionError, type CampusLocationSample } from '@/lib/campus-location'
import type { CampusBootstrapResult, EscalationRecord } from '@/lib/supabase/db'
import type {
  CampusNotification,
  CategoryConfig,
  Complaint,
  ComplaintFeedback,
  DepartmentConfig,
  DepartmentName,
  StaffMember,
  Status,
  TriageAnalysis,
  UserAccount,
  UserRole,
} from '@/lib/types'

const CHANNEL_NAME = 'campusresolve_realtime_ping'

export type PublicUser = Omit<UserAccount, 'passwordHash'>

interface BootstrapResponse extends CampusBootstrapResult {
  authenticated?: boolean
  currentUser?: PublicUser | null
}

export interface NewComplaintPayload {
  title: string
  description: string
  location: string
  building: string
  isEmergency: boolean
  voiceUsed?: boolean
  imageDataUrl?: string
  imageName?: string
  evidenceReviewToken?: string
  selectedStaffId?: string
  chatbotMetadata?: {
    categoryId?: string
    problemId?: string
    followUpId?: string
    assignmentMode?: 'auto' | 'manual'
  }
  locationCheck: CampusLocationSample
  analysis: TriageAnalysis & { similarReportsCount?: number; estimatedImpactStudents?: number }
}

interface CampusContextValue {
  loading: boolean
  configured: boolean
  missingEnv: string[]
  schemaReady: boolean
  schemaError?: string
  emptyDatabase: boolean
  authenticated: boolean
  accounts: PublicUser[]
  departments: DepartmentConfig[]
  staff: StaffMember[]
  categories: CategoryConfig[]
  complaints: Complaint[]
  notifications: CampusNotification[]
  escalations: EscalationRecord[]
  currentUser: PublicUser | null
  refresh: () => Promise<void>
  seedDatabase: () => Promise<{ ok: boolean; error?: string }>
  login: (identifier: string, password: string, expectedRole?: UserRole) => Promise<{ ok: boolean; error?: string; user?: PublicUser }>
  registerStudent: (input: {
    name: string
    email: string
    rollNo: string
    program: string
    password: string
  }) => Promise<{ ok: boolean; error?: string; user?: PublicUser }>
  logout: () => Promise<void>
  createComplaint: (payload: NewComplaintPayload) => Promise<string | null>
  acceptComplaint: (complaintId: string, staffName?: string) => Promise<void>
  updateComplaintStatus: (complaintId: string, nextStatus: Status, staffName: string, note?: string) => Promise<void>
  addComplaintRemark: (complaintId: string, author: string, role: UserRole, text: string) => Promise<void>
  requestComplaintInfo: (complaintId: string, staffName: string, question: string) => Promise<void>
  replyToInfoRequest: (complaintId: string, studentName: string, replyText: string) => Promise<void>
  confirmComplaintResolved: (complaintId: string) => Promise<void>
  reopenComplaint: (complaintId: string, reason: string, locationCheck: CampusLocationSample) => Promise<void>
  submitComplaintFeedback: (complaintId: string, feedback: Omit<ComplaintFeedback, 'submittedAt'>) => Promise<void>
  reassignComplaint: (complaintId: string, department: DepartmentName, ownerId: string, ownerName: string) => Promise<void>
  escalateComplaint: (complaintId: string, targetTier: 1 | 2 | 3, reason?: string) => Promise<void>
  runAutoEscalationSweep: () => Promise<number>
  markNotificationRead: (id: string) => Promise<void>
  markAllNotificationsRead: (role: UserRole) => Promise<void>
  addDepartment: (dept: Omit<DepartmentConfig, 'id'>) => Promise<void>
  toggleDepartment: (id: string) => Promise<void>
  addStaffMember: (member: Omit<StaffMember, 'id' | 'resolvedCount' | 'avgResolutionHours' | 'rating'>) => Promise<void>
  toggleStaffMember: (id: string) => Promise<void>
  addCategory: (cat: Omit<CategoryConfig, 'id'>) => Promise<void>
  toggleCategory: (id: string) => Promise<void>
}

const CampusContext = createContext<CampusContextValue | null>(null)

export function CampusProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<BootstrapResponse>({
    configured: true,
    missingEnv: [],
    schemaReady: true,
    emptyDatabase: false,
    authenticated: false,
    currentUser: null,
    users: [],
    departments: [],
    staff: [],
    categories: [],
    complaints: [],
    notifications: [],
    escalations: [],
  })

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/campus/bootstrap', { cache: 'no-store' })
      const json = (await res.json()) as BootstrapResponse
      setData(json)
    } catch {
      // keep state
    } finally {
      setLoading(false)
    }
  }, [])

  const broadcastChange = useCallback(() => {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      const bc = new BroadcastChannel(CHANNEL_NAME)
      bc.postMessage({ type: 'refresh' })
      bc.close()
    }
  }, [])

  useEffect(() => {
    refresh()

    let bc: BroadcastChannel | null = null
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      bc = new BroadcastChannel(CHANNEL_NAME)
      bc.onmessage = () => refresh()
    }

    return () => {
      bc?.close()
    }
  }, [refresh])

  const lastWatermarkRef = useRef<string | null>(null)
  useEffect(() => {
    if (!data.authenticated) {
      lastWatermarkRef.current = null
      return
    }

    let cancelled = false
    const checkSync = async () => {
      if (cancelled || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) return
      try {
        const res = await fetch('/api/campus/sync', { cache: 'no-store' })
        if (!res.ok) return
        const json = (await res.json()) as { ok?: boolean; watermark?: string }
        if (!json.ok || !json.watermark) return
        if (lastWatermarkRef.current !== null && lastWatermarkRef.current !== json.watermark) {
          await refresh()
        }
        lastWatermarkRef.current = json.watermark
      } catch {
        // ignore transient polling failure
      }
    }

    void checkSync()
    const interval = window.setInterval(checkSync, 12_000)
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void checkSync()
      }
    }
    window.addEventListener('focus', onFocusOrVisible)
    document.addEventListener('visibilitychange', onFocusOrVisible)

    return () => {
      cancelled = true
      window.clearInterval(interval)
      window.removeEventListener('focus', onFocusOrVisible)
      document.removeEventListener('visibilitychange', onFocusOrVisible)
    }
  }, [data.authenticated, refresh])

  const seedDatabase = useCallback(async () => {
    const res = await fetch('/api/campus/seed', { method: 'POST' })
    const json = (await res.json()) as { ok: boolean; error?: string }
    if (json.ok) {
      await refresh()
      broadcastChange()
    }
    return json
  }, [refresh, broadcastChange])

  const login = useCallback(
    async (identifier: string, password: string, expectedRole?: UserRole) => {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password, expectedRole }),
      })
      const json = (await res.json()) as { ok: boolean; error?: string; user?: PublicUser }
      if (json.ok) {
        await refresh()
        broadcastChange()
      }
      return json
    },
    [refresh, broadcastChange],
  )

  const registerStudent = useCallback(
    async (input: { name: string; email: string; rollNo: string; program: string; password: string }) => {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const json = (await res.json()) as { ok: boolean; error?: string; user?: PublicUser }
      if (json.ok) {
        await refresh()
        broadcastChange()
      }
      return json
    },
    [refresh, broadcastChange],
  )

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    await refresh()
    broadcastChange()
  }, [refresh, broadcastChange])

  const postAction = useCallback(
    async (action: string, payload: Record<string, unknown>) => {
      const res = await fetch('/api/campus/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, payload }),
      })
      const json = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; code?: string } | null
      if (!res.ok || !json?.ok) {
        throw new ApiActionError(
          json?.error || 'Could not complete campus action. Please retry.',
          res.status,
          json?.code,
        )
      }
      await refresh()
      broadcastChange()
      return json
    },
    [refresh, broadcastChange],
  )

  const createComplaint = useCallback(
    async (payload: NewComplaintPayload): Promise<string | null> => {
      const res = await fetch('/api/campus/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean
        id?: string
        error?: string
        code?: string
      } | null
      if (!res.ok || !json?.ok || !json?.id) {
        throw new ApiActionError(
          json?.error || 'Could not submit complaint. Please verify your campus location and retry.',
          res.status,
          json?.code,
        )
      }
      await refresh()
      broadcastChange()
      return json.id
    },
    [refresh, broadcastChange],
  )

  return (
    <CampusContext.Provider
      value={{
        loading,
        configured: data.configured,
        missingEnv: data.missingEnv,
        schemaReady: data.schemaReady,
        schemaError: data.schemaError,
        emptyDatabase: data.emptyDatabase,
        authenticated: Boolean(data.authenticated),
        accounts: data.users,
        departments: data.departments,
        staff: data.staff,
        categories: data.categories,
        complaints: data.complaints,
        notifications: data.notifications,
        escalations: data.escalations,
        currentUser: data.currentUser ?? null,
        refresh,
        seedDatabase,
        login,
        registerStudent,
        logout,
        createComplaint,
        acceptComplaint: async (complaintId, staffName) => {
          await postAction('accept_complaint', { complaintId, staffName })
        },
        updateComplaintStatus: async (complaintId, nextStatus, staffName, note) => {
          await postAction('update_status', { complaintId, nextStatus, staffName, note })
        },
        addComplaintRemark: async (complaintId, author, role, text) => {
          await postAction('add_remark', { complaintId, author, role, text })
        },
        requestComplaintInfo: async (complaintId, staffName, question) => {
          await postAction('request_info', { complaintId, staffName, question })
        },
        replyToInfoRequest: async (complaintId, studentName, replyText) => {
          await postAction('reply_info', { complaintId, studentName, replyText })
        },
        confirmComplaintResolved: async (complaintId) => {
          await postAction('confirm_resolved', { complaintId })
        },
        reopenComplaint: async (complaintId, reason, locationCheck) => {
          await postAction('reopen_complaint', { complaintId, reason, locationCheck })
        },
        submitComplaintFeedback: async (complaintId, feedback) => {
          await postAction('submit_feedback', { complaintId, ...feedback })
        },
        reassignComplaint: async (complaintId, department, ownerId, ownerName) => {
          await postAction('reassign_complaint', { complaintId, department, ownerId, ownerName })
        },
        escalateComplaint: async (complaintId, targetTier, reason) => {
          await postAction('escalate_complaint', { complaintId, targetTier, reason })
        },
        runAutoEscalationSweep: async () => {
          const res = (await postAction('run_escalation_sweep', {})) as { escalatedCount?: number }
          return res.escalatedCount ?? 0
        },
        markNotificationRead: async (id) => {
          await postAction('mark_notification_read', { id })
        },
        markAllNotificationsRead: async (role) => {
          await postAction('mark_all_notifications_read', { role })
        },
        addDepartment: async (dept) => {
          await postAction('add_department', dept as unknown as Record<string, unknown>)
        },
        toggleDepartment: async (id) => {
          await postAction('toggle_department', { id })
        },
        addStaffMember: async (member) => {
          await postAction('add_staff', member as unknown as Record<string, unknown>)
        },
        toggleStaffMember: async (id) => {
          await postAction('toggle_staff', { id })
        },
        addCategory: async (cat) => {
          await postAction('add_category', cat as unknown as Record<string, unknown>)
        },
        toggleCategory: async (id) => {
          await postAction('toggle_category', { id })
        },
      }}
    >
      {children}
    </CampusContext.Provider>
  )
}

export function useCampus() {
  const ctx = useContext(CampusContext)
  if (!ctx) throw new Error('useCampus must be used inside CampusProvider')
  return ctx
}
