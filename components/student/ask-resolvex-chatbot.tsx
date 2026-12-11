'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Eye,
  HelpCircle,
  Loader2,
  MapPin,
  MessageSquareText,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCampus } from '@/lib/store'
import { SharedEvidenceReview } from '@/components/student/shared-evidence-review'
import { SharedComplaintConfirmation, SharedComplaintSuccess } from '@/components/student/shared-complaint-confirmation'
import {
  ApiActionError,
  isLocationErrorCode,
  mapServerLocationCodeToState,
  requestFreshBrowserLocation,
  verifyCampusLocationOnServer,
  type LocationCheckState,
} from '@/lib/campus-location'
import {
  buildChatbotTriagePayload,
  CHAT_CATEGORIES,
  CHAT_HELP_TOPICS,
  clearDownstreamFromStep,
  getBuildingsForCategory,
  getCategoryConfig,
  type ChatCategoryId,
  type ChatDraft,
  type ChatStep,
} from '@/lib/chatbot-config'
import type { EligibleStaffOption } from '@/app/api/campus/staff-options/route'
import type { DepartmentName, PhotoEvidenceAnalysis, TriageAnalysis } from '@/lib/types'
import { EmergencySecurityNotice, LocationPermissionHelp } from '@/components/student/verify-campus-location'

interface ChatBubble {
  id: string
  sender: 'bot' | 'user'
  text: string
  meta?: string
}

interface ListMenuConfig {
  title: string
  options: Array<{ id: string; label: string; hint?: string }>
  onSelect: (id: string) => void
}

const MAX_PHOTO_BYTES = 2 * 1024 * 1024

export function AskResolvexChatbot() {
  const pathname = usePathname()
  const router = useRouter()
  const { authenticated, currentUser, complaints, createComplaint } = useCampus()

  const showLauncher = pathname === '/' || pathname.startsWith('/student')

  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<ChatStep>('welcome')
  const [stepHistory, setStepHistory] = useState<ChatStep[]>([])
  const [draft, setDraft] = useState<ChatDraft>({ assignmentMode: 'auto' })
  const [messages, setMessages] = useState<ChatBubble[]>([
    {
      id: 'welcome-1',
      sender: 'bot',
      text: 'How can I help you?',
      meta: 'Ask ResolveX · Campus Assistant',
    },
  ])
  const [listMenu, setListMenu] = useState<ListMenuConfig | null>(null)
  const [textInput, setTextInput] = useState('')
  const [locState, setLocState] = useState<LocationCheckState>('idle')
  const [locError, setLocError] = useState<string | null>(null)
  const [staffOptions, setStaffOptions] = useState<EligibleStaffOption[]>([])
  const [proposedAutoStaff, setProposedAutoStaff] = useState<EligibleStaffOption | null>(null)
  const [staffLoading, setStaffLoading] = useState(false)
  const [triageError, setTriageError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitLocState, setSubmitLocState] = useState<LocationCheckState>('idle')
  const [submitting, setSubmitting] = useState(false)
  const [routingChangedFrom, setRoutingChangedFrom] = useState<DepartmentName | null>(null)
  const [statusAnnouncement, setStatusAnnouncement] = useState('')
  const [evidenceState, setEvidenceState] = useState<
    | { status: 'idle' }
    | { status: 'checking'; signature: string }
    | { status: 'ready'; signature: string; review: PhotoEvidenceAnalysis; token: string }
    | { status: 'error'; signature: string; message: string }
  >({ status: 'idle' })

  const threadRef = useRef<HTMLDivElement>(null)
  const isNearBottomRef = useRef(true)
  const [showJumpToLatest, setShowJumpToLatest] = useState(false)
  const scrollEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const locInFlightRef = useRef(false)
  const autoOpenedFromQueryRef = useRef(false)
  const evidenceAbortRef = useRef<AbortController | null>(null)
  const latestEvidenceSigRef = useRef<string>('')

  const isStudentSignedIn = Boolean(authenticated && currentUser?.role === 'student')

  const myTickets = useMemo(() => {
    if (!isStudentSignedIn || !currentUser) return []
    return complaints.filter((c) => c.studentId === currentUser.id)
  }, [complaints, currentUser, isStudentSignedIn])

  // Auto-open when redirected back to /student?chat=1 after student login
  useEffect(() => {
    if (autoOpenedFromQueryRef.current) return
    if (typeof window === 'undefined') return
    if (pathname.startsWith('/student')) {
      const sp = new URLSearchParams(window.location.search)
      if (sp.get('chat') === '1') {
        autoOpenedFromQueryRef.current = true
        setOpen(true)
      }
    }
  }, [pathname])

  useEffect(() => {
    return () => {
      evidenceAbortRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (!open || !isNearBottomRef.current) return
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, step, open, listMenu, locState, submitError])

  const appendMessages = useCallback((...newMsgs: Array<Omit<ChatBubble, 'id'>>) => {
    setMessages((prev) => [
      ...prev,
      ...newMsgs.map((m, i) => ({
        ...m,
        id: `msg-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      })),
    ])
  }, [])

  const goToStep = useCallback((nextStep: ChatStep, pushHistory = true) => {
    setListMenu(null)
    setTextInput('')
    setStep((curr) => {
      if (pushHistory && curr !== nextStep) {
        setStepHistory((h) => [...h, curr])
      }
      return nextStep
    })
  }, [])

  const fetchStaffForDepartment = useCallback(async (department: DepartmentName) => {
    setStaffLoading(true)
    try {
      const res = await fetch(`/api/campus/staff-options?department=${encodeURIComponent(department)}`, {
        cache: 'no-store',
      })
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean
        staff?: EligibleStaffOption[]
        proposedAutoAssignee?: EligibleStaffOption | null
      } | null
      if (!res.ok || !json?.ok) {
        setStaffOptions([])
        setProposedAutoStaff(null)
        return { staff: [] as EligibleStaffOption[], auto: null as EligibleStaffOption | null }
      }
      const list = json.staff ?? []
      const auto = json.proposedAutoAssignee ?? null
      setStaffOptions(list)
      setProposedAutoStaff(auto)
      return { staff: list, auto }
    } catch {
      setStaffOptions([])
      setProposedAutoStaff(null)
      return { staff: [] as EligibleStaffOption[], auto: null as EligibleStaffOption | null }
    } finally {
      setStaffLoading(false)
    }
  }, [])

  const activeEvidenceDraft = useMemo<ChatDraft>(() => {
    if (step === 'media_or_note' && textInput.trim()) {
      return { ...draft, note: textInput.trim() }
    }
    return draft
  }, [draft, step, textInput])

  const evidenceDraftSignature = useMemo(() => {
    if (!activeEvidenceDraft.imageDataUrl) return ''
    const payload = buildChatbotTriagePayload(activeEvidenceDraft)
    return `${activeEvidenceDraft.imageDataUrl.length}:${activeEvidenceDraft.imageDataUrl.slice(0, 64)}:${activeEvidenceDraft.imageDataUrl.slice(-32)}|${payload.title}|${payload.details}|${payload.location}|${payload.building}`
  }, [activeEvidenceDraft])

  const clearEvidenceState = useCallback(() => {
    evidenceAbortRef.current?.abort()
    latestEvidenceSigRef.current = ''
    setEvidenceState({ status: 'idle' })
  }, [])

  const runChatEvidenceReview = useCallback(async (targetDraft: ChatDraft, targetSig: string) => {
    if (!targetDraft.imageDataUrl || !targetSig) return
    evidenceAbortRef.current?.abort()
    const controller = new AbortController()
    evidenceAbortRef.current = controller
    latestEvidenceSigRef.current = targetSig
    setEvidenceState({ status: 'checking', signature: targetSig })

    try {
      const triageInput = buildChatbotTriagePayload(targetDraft)
      const res = await fetch('/api/campus/evidence/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          imageDataUrl: targetDraft.imageDataUrl,
          title: triageInput.title,
          description: triageInput.details,
          location: triageInput.location,
          building: triageInput.building,
        }),
      })

      const json = (await res.json().catch(() => null)) as {
        ok?: boolean
        review?: PhotoEvidenceAnalysis
        reviewToken?: string
        error?: string
      } | null

      if (controller.signal.aborted || latestEvidenceSigRef.current !== targetSig) {
        return
      }

      if (!res.ok || !json?.ok || !json.review || !json.reviewToken) {
        setEvidenceState({
          status: 'error',
          signature: targetSig,
          message: 'AI photo review is unavailable. Your photo can still be sent to staff.',
        })
        return
      }

      setEvidenceState({
        status: 'ready',
        signature: targetSig,
        review: json.review,
        token: json.reviewToken,
      })
    } catch {
      if (controller.signal.aborted || latestEvidenceSigRef.current !== targetSig) {
        return
      }
      setEvidenceState({
        status: 'error',
        signature: targetSig,
        message: 'AI photo review is unavailable. Your photo can still be sent to staff.',
      })
    }
  }, [])

  // Re-run photo review automatically if note/report text changes while a photo is attached
  useEffect(() => {
    if (!activeEvidenceDraft.imageDataUrl || !evidenceDraftSignature) {
      return
    }
    if (
      (evidenceState.status === 'ready' || evidenceState.status === 'checking' || evidenceState.status === 'error') &&
      evidenceState.signature === evidenceDraftSignature
    ) {
      return
    }

    // Clear stale verdict immediately before debounced re-analysis
    latestEvidenceSigRef.current = evidenceDraftSignature
    if (evidenceState.status !== 'idle') {
      evidenceAbortRef.current?.abort()
      setEvidenceState({ status: 'idle' })
    }

    const delayMs = step === 'media_or_note' && textInput.trim() ? 600 : 120
    const timer = window.setTimeout(() => {
      void runChatEvidenceReview(activeEvidenceDraft, evidenceDraftSignature)
    }, delayMs)

    return () => {
      window.clearTimeout(timer)
    }
  }, [activeEvidenceDraft, evidenceDraftSignature, evidenceState, runChatEvidenceReview, step, textInput])

  function handleStartOver() {
    clearEvidenceState()
    setDraft({ assignmentMode: 'auto' })
    setStep('welcome')
    setStepHistory([])
    setListMenu(null)
    setTextInput('')
    setLocState('idle')
    setLocError(null)
    setStaffOptions([])
    setProposedAutoStaff(null)
    setTriageError(null)
    setSubmitError(null)
    setSubmitLocState('idle')
    setRoutingChangedFrom(null)
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: 'bot',
        text: 'How can I help you?',
        meta: 'Ask ResolveX · Campus Assistant',
      },
    ])
    setStatusAnnouncement('Conversation restarted.')
  }

  function handleBack() {
    setListMenu(null)
    setSubmitError(null)
    setTriageError(null)
    if (stepHistory.length === 0) {
      setStep('welcome')
      return
    }
    const prev = stepHistory[stepHistory.length - 1]
    setStepHistory((h) => h.slice(0, -1))
    const target = prev === 'analyzing' ? 'staff_choice' : prev
    clearEvidenceState()
    setDraft((d) => clearDownstreamFromStep(d, target))
    setStep(target)
    setStatusAnnouncement('Returned to previous step.')
  }

  function handleSelectMainAction(action: 'report' | 'track' | 'help') {
    if (action === 'help') {
      appendMessages(
        { sender: 'user', text: 'Get help' },
        { sender: 'bot', text: 'Choose a help topic below:' },
      )
      goToStep('help_topic')
      return
    }

    if (action === 'track') {
      appendMessages({ sender: 'user', text: 'Track a ticket' })
      if (!isStudentSignedIn) {
        appendMessages({
          sender: 'bot',
          text: 'Please sign in with your student account to view your tickets. I will bring you back here right after login.',
        })
        goToStep('track_list')
        return
      }
      appendMessages({
        sender: 'bot',
        text:
          myTickets.length > 0
            ? `You have ${myTickets.length} ticket${myTickets.length === 1 ? '' : 's'}. Select one to open it in the tracker:`
            : 'You do not have any submitted tickets yet.',
      })
      goToStep('track_list')
      return
    }

    // Report an issue
    appendMessages({ sender: 'user', text: 'Report an issue' })
    if (!isStudentSignedIn) {
      appendMessages({
        sender: 'bot',
        text: 'Please sign in as a student before reporting an issue. Your chatbot session will open right after login.',
      })
      goToStep('location_check')
      return
    }
    setLocState('idle')
    setLocError(null)
    appendMessages({
      sender: 'bot',
      text: "Allow location access to check that you're on campus. We only use it during this submission.",
    })
    goToStep('location_check')
  }

  async function handleCheckCampusLocation() {
    if (locInFlightRef.current) return
    locInFlightRef.current = true
    setLocState('checking')
    setLocError(null)

    try {
      const browserRes = await requestFreshBrowserLocation()
      if (!browserRes.ok) {
        setLocState(browserRes.state)
        setLocError(browserRes.error)
        return
      }
      const serverRes = await verifyCampusLocationOnServer(browserRes.sample)
      if (!serverRes.ok) {
        setLocState(serverRes.state)
        setLocError(serverRes.error)
        return
      }
      setLocState('on_campus')
      appendMessages(
        { sender: 'user', text: 'Campus location verified' },
        { sender: 'bot', text: 'You are on campus. Which category best fits the issue?' },
      )
      setStatusAnnouncement('Campus location verified. Choose a category.')
      goToStep('category')
    } finally {
      locInFlightRef.current = false
    }
  }

  function handleSelectCategory(categoryId: ChatCategoryId) {
    const cat = getCategoryConfig(categoryId)
    if (!cat) return
    setDraft({ categoryId, assignmentMode: 'auto' })
    setRoutingChangedFrom(null)
    appendMessages({ sender: 'user', text: cat.label })

    if (categoryId === 'other') {
      appendMessages({
        sender: 'bot',
        text: 'Please write a short description of the issue so our triage engine can route it.',
      })
      goToStep('problem_other_text')
      return
    }

    appendMessages({
      sender: 'bot',
      text: `What ${cat.label.toLowerCase()} issue are you facing?`,
    })
    goToStep('problem')
  }

  function handleSelectProblem(problemId: string) {
    const cat = getCategoryConfig(draft.categoryId)
    const prob = cat?.problems.find((p) => p.id === problemId)
    if (!cat || !prob) return

    const nextDraft: ChatDraft = {
      ...clearDownstreamFromStep(draft, 'problem'),
      problemId: prob.id,
      problemLabel: prob.label,
      isDangerous: Boolean(prob.isDangerous),
    }
    setDraft(nextDraft)
    appendMessages({ sender: 'user', text: prob.label })

    if (prob.isDangerous) {
      appendMessages({
        sender: 'bot',
        text: 'Safety alert: Please stay clear of the hazard and contact Campus Security immediately (cso@acropolis.in or 112) while completing this report.',
      })
    }

    if (prob.requiresText) {
      appendMessages({
        sender: 'bot',
        text: 'Briefly describe the issue below:',
      })
      goToStep('problem_other_text')
      return
    }

    const followUp = cat.getFollowUp(prob.id)
    if (followUp) {
      appendMessages({ sender: 'bot', text: followUp.question })
      goToStep('follow_up')
      return
    }

    appendMessages({
      sender: 'bot',
      text: cat.id === 'hostel' ? 'Which hostel block is this in?' : 'Which campus building is this in?',
    })
    goToStep('building')
  }

  function handleSubmitOtherText(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = textInput.trim()
    if (trimmed.length < 3) return
    const cat = getCategoryConfig(draft.categoryId)
    const nextDraft: ChatDraft = {
      ...draft,
      otherText: trimmed,
      problemLabel: draft.problemLabel || 'Other',
      analysis: undefined,
    }
    setDraft(nextDraft)
    appendMessages({ sender: 'user', text: trimmed })

    const followUp = draft.problemId ? cat?.getFollowUp(draft.problemId) : null
    if (followUp) {
      appendMessages({ sender: 'bot', text: followUp.question })
      goToStep('follow_up')
      return
    }

    appendMessages({
      sender: 'bot',
      text: cat?.id === 'hostel' ? 'Which hostel block is this in?' : 'Which campus building is this in?',
    })
    goToStep('building')
  }

  function handleSelectFollowUp(followId: string) {
    const cat = getCategoryConfig(draft.categoryId)
    const followUp = draft.problemId ? cat?.getFollowUp(draft.problemId) : null
    const opt = followUp?.options.find((o) => o.id === followId)
    if (!opt) return

    setDraft((d) => ({
      ...clearDownstreamFromStep(d, 'follow_up'),
      followUpId: opt.id,
      followUpLabel: opt.label,
    }))
    appendMessages(
      { sender: 'user', text: opt.label },
      {
        sender: 'bot',
        text: cat?.id === 'hostel' ? 'Which hostel block is this in?' : 'Which campus building is this in?',
      },
    )
    goToStep('building')
  }

  function handleSelectBuilding(buildingName: string) {
    const cat = getCategoryConfig(draft.categoryId)
    setDraft((d) => ({
      ...clearDownstreamFromStep(d, 'building'),
      building: buildingName,
    }))
    appendMessages(
      { sender: 'user', text: buildingName },
      {
        sender: 'bot',
        text:
          cat?.id === 'hostel'
            ? 'Which room number or shared area in this block? (e.g. Room 204, Washroom, Corridor)'
            : 'Which floor, room, or nearby landmark? (Optional — you can skip if not sure)',
      },
    )
    goToStep('room')
  }

  function handleSubmitRoom(skip = false) {
    const val = skip ? '' : textInput.trim()
    setDraft((d) => ({
      ...d,
      roomDetail: val,
      analysis: undefined,
    }))
    appendMessages(
      { sender: 'user', text: val || 'Not sure / Skip' },
      {
        sender: 'bot',
        text: 'Would you like to attach a photo or add a short note? (Optional)',
      },
    )
    goToStep('media_or_note')
  }

  async function handleFinishMediaAndPrepareStaff(skip = false) {
    const noteVal = skip ? draft.note : textInput.trim() || draft.note
    const updatedDraft: ChatDraft = {
      ...draft,
      note: noteVal,
      analysis: undefined,
    }
    setDraft(updatedDraft)
    const summaryLabel = updatedDraft.imageName && noteVal
      ? `Photo (${updatedDraft.imageName}) + note added`
      : updatedDraft.imageName
        ? `Photo attached (${updatedDraft.imageName})`
        : noteVal
          ? `Note: "${noteVal}"`
          : 'No photo or extra note'

    const cat = getCategoryConfig(updatedDraft.categoryId)
    const initialDept: DepartmentName = cat?.initialDepartment ?? 'Administration'

    appendMessages(
      { sender: 'user', text: summaryLabel },
      {
        sender: 'bot',
        text: `Who should receive this ${cat?.departmentLabel ?? initialDept} report? "Choose for me" automatically picks the primary active staff member.`,
      },
    )
    goToStep('staff_choice')
    await fetchStaffForDepartment(initialDept)
  }

  function handleImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setSubmitError('Please attach a JPEG, PNG, or WebP photo.')
      e.target.value = ''
      return
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setSubmitError('Photo must be 2 MB or smaller.')
      e.target.value = ''
      return
    }
    setSubmitError(null)
    clearEvidenceState()
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const nextUrl = reader.result as string
        setDraft((d) => ({ ...d, imageDataUrl: nextUrl, imageName: file.name }))
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  function handleRemovePhoto() {
    clearEvidenceState()
    setSubmitError(null)
    setDraft((d) => ({ ...d, imageDataUrl: undefined, imageName: undefined }))
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function runAutomatedTriageAndReview(nextDraft: ChatDraft) {
    setTriageError(null)
    setSubmitError(null)
    setRoutingChangedFrom(null)
    goToStep('analyzing')

    try {
      const payload = buildChatbotTriagePayload(nextDraft)
      const res = await fetch('/api/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const analysis = (await res.json()) as TriageAnalysis & {
        error?: string
        similarReportsCount?: number
        estimatedImpactStudents?: number
      }
      if (!res.ok || !analysis.department) {
        throw new Error(analysis.error || 'Could not analyze complaint.')
      }

      const initialCat = getCategoryConfig(nextDraft.categoryId)
      const initialDept = initialCat?.initialDepartment
      const deptChanged = Boolean(initialDept && analysis.department !== initialDept && nextDraft.categoryId !== 'other')

      const { auto } = await fetchStaffForDepartment(analysis.department)

      const enrichedDraft: ChatDraft = {
        ...nextDraft,
        analysis,
      }

      if (deptChanged) {
        setRoutingChangedFrom(initialDept ?? null)
        // Preserve manual selection info without silently replacing it; ask student to confirm or pick again
        setDraft(enrichedDraft)
        appendMessages({
          sender: 'bot',
          text: `Automated review suggests routing this to ${analysis.department} instead of ${initialDept}. ${analysis.reasoning}`,
        })
        goToStep('routing_changed_staff', false)
        return
      }

      if (enrichedDraft.assignmentMode === 'auto') {
        enrichedDraft.selectedStaffId = auto?.id
        enrichedDraft.selectedStaffName = auto?.name
        enrichedDraft.selectedStaffRole = auto?.roleLabel
      }
      setDraft(enrichedDraft)
      appendMessages({
        sender: 'bot',
        text: 'Automated review complete. Please verify your summary below and click Confirm & Send.',
      })
      goToStep('review', false)
      setStatusAnnouncement('Automated review ready. Confirm and send when ready.')
    } catch (err) {
      setTriageError(err instanceof Error ? err.message : 'Unable to analyze complaint right now.')
      goToStep('staff_choice', false)
    }
  }

  async function handleConfirmAndSend() {
    if (!draft.analysis || submitting) return
    setSubmitting(true)
    setSubmitError(null)
    setSubmitLocState('checking')

    try {
      const locRes = await requestFreshBrowserLocation()
      if (!locRes.ok) {
        setSubmitLocState(locRes.state)
        setSubmitError(locRes.error)
        return
      }

      setSubmitLocState('on_campus')
      const triageInput = buildChatbotTriagePayload(draft)
      const activeEvidenceToken =
        draft.imageDataUrl && evidenceState.status === 'ready' && evidenceState.signature === evidenceDraftSignature
          ? evidenceState.token
          : undefined
      const newId = await createComplaint({
        title: triageInput.title,
        description: triageInput.details,
        location: triageInput.location,
        building: triageInput.building,
        isEmergency: triageInput.isEmergency || draft.analysis.isEmergency,
        voiceUsed: false,
        imageDataUrl: draft.imageDataUrl,
        imageName: draft.imageName,
        evidenceReviewToken: activeEvidenceToken,
        selectedStaffId: draft.assignmentMode === 'manual' ? draft.selectedStaffId : undefined,
        chatbotMetadata: {
          categoryId: draft.categoryId,
          problemId: draft.problemId,
          followUpId: draft.followUpId,
          assignmentMode: draft.assignmentMode,
        },
        locationCheck: locRes.sample,
        analysis: draft.analysis,
      })

      if (!newId) {
        throw new Error('Ticket submission did not return a ticket ID.')
      }

      setDraft((d) => ({ ...d, confirmedTicketId: newId }))
      appendMessages({
        sender: 'bot',
        text: `Ticket ${newId} has been submitted to ${draft.analysis.department}.`,
        meta: 'Saved to Supabase',
      })
      goToStep('submitted', false)
      setStatusAnnouncement(`Ticket ${newId} submitted.`)
    } catch (err) {
      if (err instanceof ApiActionError && err.code === 'STAFF_UNAVAILABLE') {
        setSubmitError(err.message)
        setDraft((d) => ({
          ...d,
          assignmentMode: 'auto',
          selectedStaffId: undefined,
          selectedStaffName: undefined,
          selectedStaffRole: undefined,
        }))
        if (draft.analysis?.department) {
          await fetchStaffForDepartment(draft.analysis.department)
        }
        goToStep('staff_choice', false)
        return
      }
      if (err instanceof ApiActionError && isLocationErrorCode(err.code)) {
        setSubmitLocState(mapServerLocationCodeToState(err.code))
      } else {
        setSubmitLocState('service_error')
      }
      setSubmitError(err instanceof Error ? err.message : 'Could not submit ticket. Please retry.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleTrackTicket(ticketId: string) {
    setOpen(false)
    if (pathname.startsWith('/student')) {
      window.dispatchEvent(new CustomEvent('resolvex:select-ticket', { detail: { id: ticketId } }))
      router.replace(`/student?ticket=${encodeURIComponent(ticketId)}`)
      return
    }
    router.push(`/student?ticket=${encodeURIComponent(ticketId)}`)
  }

  if (!showLauncher) return null

  const activeCategory = getCategoryConfig(draft.categoryId)
  const activeFollowUp = draft.problemId ? activeCategory?.getFollowUp(draft.problemId) : null

  const themeVars = {
    '--cx-bg': '#111714',
    '--cx-panel': '#19211C',
    '--cx-surface': '#101713',
    '--cx-surface-alt': '#222D25',
    '--cx-fg': '#F5F5ED',
    '--cx-muted': '#A3ACA5',
    '--cx-border': '#303C32',
    '--cx-border-strong': '#435446',
    '--cx-accent': '#D5F64A',
    '--cx-accent-hover': '#E1FB6F',
    '--cx-on-accent': '#111714',
    '--cx-accent-soft': 'rgba(213, 246, 74, 0.14)',
    '--cx-header-bg': '#111714',
    '--cx-header-fg': '#F5F5ED',
    '--cx-header-sub': '#A3ACA5',
    '--cx-header-hover': '#19211C',
    '--cx-success-bg': 'rgba(101, 217, 139, 0.15)',
    '--cx-success-fg': '#65D98B',
    '--cx-warn-bg': 'rgba(242, 186, 73, 0.15)',
    '--cx-warn-fg': '#F2BA49',
    '--cx-err-bg': 'rgba(248, 113, 113, 0.15)',
    '--cx-err-fg': '#F87171',
  } as React.CSSProperties

  return (
    <div style={themeVars} className="font-[family-name:var(--font-geist-sans)]">
      <span className="sr-only" aria-live="polite">
        {statusAnnouncement}
      </span>

      {/* Floating Launcher (Single Electric-Lime Pill) */}
      <AnimatePresence>
        {!open && (
          <motion.button
            key="resolvex-chat-launcher"
            type="button"
            initial={{ opacity: 0, scale: 0.92, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 10 }}
            whileHover={{ scale: 1.03, y: -2 }}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => setOpen(true)}
            aria-label="Open Ask ResolveX chatbot"
            aria-expanded={open}
            className="fixed right-4 bottom-4 z-40 inline-flex h-12 items-center gap-2.5 rounded-full border border-[#D5F64A] bg-[#D5F64A] px-5 text-sm font-bold text-[#111714] shadow-[0_14px_34px_-10px_rgba(213,246,74,0.45)] transition-colors hover:bg-[#E1FB6F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A] sm:right-6 sm:bottom-6"
          >
            <MessageSquareText className="size-4 text-[#111714]" aria-hidden />
            <span>Ask ResolveX</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Backdrop on mobile */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="resolvex-chat-backdrop"
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs sm:hidden"
          />
        )}
      </AnimatePresence>

      {/* Chat Panel (Spacious Desktop Panel / Full-Height Mobile Sheet) */}
      <AnimatePresence>
        {open && (
          <motion.section
            key="resolvex-chat-dialog"
            role="dialog"
            aria-label="Ask ResolveX Assistant"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-x-0 bottom-0 z-50 flex h-[92dvh] flex-col overflow-hidden rounded-t-3xl border border-[#303C32] bg-[#111714] text-[#F5F5ED] shadow-[0_24px_70px_-18px_rgba(0,0,0,0.75)] sm:inset-x-auto sm:right-6 sm:bottom-6 sm:h-[min(680px,calc(100dvh-3rem))] sm:w-[440px] sm:rounded-2xl"
          >
            {/* Header */}
            <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#303C32] bg-[#111714] px-4 py-3.5 text-[#F5F5ED]">
              <div className="flex items-center gap-2.5">
                {step !== 'welcome' && (
                  <button
                    type="button"
                    onClick={handleBack}
                    aria-label="Go back"
                    className="rounded-lg p-1.5 text-[#A3ACA5] transition-colors hover:bg-[#19211C] hover:text-[#F5F5ED]"
                  >
                    <ArrowLeft className="size-4" aria-hidden />
                  </button>
                )}
                <div className="flex size-8 items-center justify-center rounded-full border border-[#303C32] bg-[#19211C] text-[#D5F64A]">
                  <MessageSquareText className="size-4" aria-hidden />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold tracking-tight text-[#F5F5ED]">
                    Ask Resolve<span className="text-[#D5F64A]">X</span>
                  </h2>
                  <p className="text-[11px] text-[#A3ACA5]">Campus Support Assistant</p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {step !== 'welcome' && (
                  <button
                    type="button"
                    onClick={handleStartOver}
                    aria-label="Start over"
                    title="Start over"
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#A3ACA5] transition-colors hover:bg-[#19211C] hover:text-[#F5F5ED]"
                  >
                    <RotateCcw className="size-3.5" aria-hidden />
                    <span className="hidden sm:inline">Reset</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close Ask ResolveX"
                  className="rounded-lg p-1.5 text-[#A3ACA5] transition-colors hover:bg-[#19211C] hover:text-[#F5F5ED]"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            </header>

            {/* Scrollable Message Thread */}
            <div
              ref={threadRef}
              onScroll={() => {
                const el = threadRef.current
                if (!el) return
                const near = el.scrollHeight - el.scrollTop - el.clientHeight < 90
                isNearBottomRef.current = near
                setShowJumpToLatest(!near)
              }}
              className="relative flex-1 space-y-3 overflow-y-auto px-4 py-4"
            >
              {messages.map((m, idx) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.15 }}
                  className={cn('flex flex-col', m.sender === 'user' ? 'items-end' : 'items-start')}
                >
                  <div
                    className={cn(
                      'max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed',
                      m.sender === 'user'
                        ? 'rounded-br-sm bg-[#D5F64A] font-medium text-[#111714]'
                        : 'rounded-bl-sm border border-[#303C32] bg-[#19211C] text-[#F5F5ED]',
                    )}
                  >
                    {m.meta && (
                      <p
                        className={cn(
                          'mb-1 text-[10px] font-bold tracking-wider uppercase',
                          m.sender === 'user' ? 'opacity-75' : 'text-[#D5F64A]',
                        )}
                      >
                        {m.meta}
                      </p>
                    )}
                    <p className="whitespace-pre-line">
                      {idx === 0 && step === 'welcome' && !isStudentSignedIn
                        ? 'Please sign in or sign up first to report or track issues through Ask ResolveX.'
                        : m.text}
                    </p>
                  </div>
                </motion.div>
              ))}

              {draft.isDangerous && step !== 'welcome' && step !== 'submitted' && (
                <EmergencySecurityNotice />
              )}

              {/* Compact Inline Campus Location Card */}
              {step === 'location_check' && isStudentSignedIn && (
                <div className="rounded-2xl border border-[#303C32] bg-[#19211C] p-3.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[#303C32] bg-[#111714] text-[#D5F64A]">
                      <MapPin className="size-4" aria-hidden />
                    </span>
                    <div>
                      <p className="font-bold text-[#F5F5ED]">Confirm you&apos;re on campus.</p>
                      <p className="text-[11px] text-[#A3ACA5]">
                        {locState === 'checking'
                          ? 'Checking campus boundary…'
                          : locState === 'on_campus'
                            ? 'Campus verified.'
                            : 'Allow location access to continue reporting.'}
                      </p>
                    </div>
                  </div>
                  {locState === 'on_campus' && (
                    <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#65D98B]/15 px-2.5 py-1 text-[11px] font-semibold text-[#65D98B]">
                      <CheckCircle2 className="size-3.5" aria-hidden />
                      Campus verified.
                    </p>
                  )}
                </div>
              )}

              {/* Inline Shared Photo Evidence Analyzer (Compact Variant) */}
              {step === 'media_or_note' && draft.imageDataUrl && (
                <SharedEvidenceReview
                  variant="compact"
                  imageDataUrl={draft.imageDataUrl}
                  imageName={draft.imageName}
                  evidenceState={
                    evidenceState.status === 'ready' && evidenceState.signature !== evidenceDraftSignature
                      ? { status: 'checking' }
                      : evidenceState
                  }
                  onReplace={() => fileInputRef.current?.click()}
                  onRemove={handleRemovePhoto}
                  onRetry={() => void runChatEvidenceReview(activeEvidenceDraft, evidenceDraftSignature)}
                />
              )}

              {/* Shared Final Confirmation inside thread */}
              {step === 'review' && draft.analysis && (
                <SharedComplaintConfirmation
                  title={buildChatbotTriagePayload(draft).title}
                  description={draft.note || undefined}
                  locationVerified
                  buildingAndRoom={`${draft.building ?? ''}${draft.roomDetail ? ` · ${draft.roomDetail}` : ''}`}
                  department={draft.analysis.department}
                  assigneeLabel={
                    draft.assignmentMode === 'manual' && draft.selectedStaffName
                      ? `${draft.selectedStaffName} (${draft.selectedStaffRole ?? draft.analysis.department})`
                      : proposedAutoStaff
                        ? `${proposedAutoStaff.name} (${proposedAutoStaff.roleLabel} · Auto-assigned)`
                        : `${draft.analysis.department} Department Queue`
                  }
                  priority={draft.analysis.priority}
                  eta={draft.analysis.estimatedResolutionText}
                  evidenceStatusLabel={
                    draft.imageDataUrl
                      ? evidenceState.status === 'ready' && evidenceState.signature === evidenceDraftSignature
                        ? `${evidenceState.review.relevance} · ${evidenceState.review.imageIntegrity}`
                        : 'Awaiting staff review'
                      : undefined
                  }
                  evidenceReady={Boolean(
                    draft.imageDataUrl &&
                      evidenceState.status === 'ready' &&
                      evidenceState.signature === evidenceDraftSignature &&
                      evidenceState.review.relevance === 'Supports the report',
                  )}
                  aiSummary={draft.analysis.summary}
                  confidence={draft.analysis.confidence}
                  similarReportsCount={draft.analysis.similarReportsCount}
                  submitting={submitting}
                  submitButtonLabel={
                    submitting
                      ? submitLocState === 'checking'
                        ? 'Verifying campus location…'
                        : 'Sending…'
                      : 'Confirm and send'
                  }
                  error={submitError}
                  onEdit={() => {
                    setSubmitError(null)
                    setDraft((d) => clearDownstreamFromStep(d, 'category'))
                    appendMessages({ sender: 'user', text: 'Edit answers' })
                    goToStep('category')
                  }}
                  onBack={() => {
                    setSubmitError(null)
                    if (draft.analysis?.department) {
                      void fetchStaffForDepartment(draft.analysis.department)
                    }
                    goToStep('routing_changed_staff')
                  }}
                  onConfirm={() => void handleConfirmAndSend()}
                />
              )}

              {/* Shared Success Screen inside thread */}
              {step === 'submitted' && draft.confirmedTicketId && (
                <SharedComplaintSuccess
                  ticketId={draft.confirmedTicketId}
                  department={draft.analysis?.department ?? 'Assigned'}
                  assigneeLabel={
                    draft.selectedStaffName ??
                    proposedAutoStaff?.name ??
                    `${draft.analysis?.department ?? 'Campus'} Staff`
                  }
                  onTrack={() => handleTrackTicket(draft.confirmedTicketId!)}
                  onSecondary={handleStartOver}
                  secondaryLabel="New chat"
                />
              )}

              {/* List Menu Overlay inside thread when opened */}
              {listMenu && (
                <div
                  role="listbox"
                  aria-label={listMenu.title}
                  className="rounded-2xl border border-[#435446] bg-[#19211C] p-2.5 shadow-md"
                >
                  <div className="mb-2 flex items-center justify-between px-2">
                    <p className="text-xs font-bold text-[#F5F5ED]">{listMenu.title}</p>
                    <button
                      type="button"
                      onClick={() => setListMenu(null)}
                      className="text-[11px] font-semibold text-[#D5F64A] hover:underline"
                    >
                      Close
                    </button>
                  </div>
                  <ul className="max-h-52 space-y-1 overflow-y-auto">
                    {listMenu.options.map((opt) => (
                      <li key={opt.id}>
                        <button
                          type="button"
                          onClick={() => listMenu.onSelect(opt.id)}
                          className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#F5F5ED] transition-colors hover:bg-[#D5F64A]/15 hover:text-[#D5F64A]"
                        >
                          <span>{opt.label}</span>
                          {opt.hint && <span className="text-[10px] font-normal text-[#A3ACA5]">{opt.hint}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>

            {/* Jump to latest control when user scrolls up */}
            {showJumpToLatest && (
              <div className="flex justify-center bg-[#111714]/90 py-1.5">
                <button
                  type="button"
                  onClick={() => {
                    isNearBottomRef.current = true
                    setShowJumpToLatest(false)
                    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[#303C32] bg-[#19211C] px-3 py-1 text-[11px] font-semibold text-[#D5F64A] shadow-sm hover:border-[#D5F64A]"
                >
                  <ChevronDown className="size-3" aria-hidden />
                  Jump to latest
                </button>
              </div>
            )}

            {/* Bottom Interactive Action Dock */}
            <div className="shrink-0 border-t border-[#303C32] bg-[#19211C] p-3.5">
              {step === 'welcome' && (
                !isStudentSignedIn ? (
                  <div className="flex flex-col gap-2">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false)
                          router.push('/login?role=student&next=%2Fstudent%3Fchat%3D1')
                        }}
                        className="h-10 rounded-xl bg-[var(--cx-accent)] px-3 text-xs font-bold text-[var(--cx-on-accent)] transition-colors hover:bg-[var(--cx-accent-hover)]"
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false)
                          router.push('/register?next=%2Fstudent%3Fchat%3D1')
                        }}
                        className="h-10 rounded-xl border border-[var(--cx-accent)] bg-transparent px-3 text-xs font-bold text-[var(--cx-accent)] transition-colors hover:bg-[var(--cx-accent-soft)]"
                      >
                        Sign Up
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectMainAction('help')}
                      className="h-9 rounded-xl border border-[var(--cx-border-strong)] bg-[var(--cx-surface)] px-3 text-xs font-semibold text-[var(--cx-fg)] transition-colors hover:bg-[var(--cx-surface-alt)]"
                    >
                      Get help
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectMainAction('report')}
                      className="h-10 rounded-xl bg-[var(--cx-accent)] px-4 text-xs font-bold text-[var(--cx-on-accent)] transition-colors hover:bg-[var(--cx-accent-hover)]"
                    >
                      Report an issue
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectMainAction('track')}
                        className="h-10 rounded-xl border border-[var(--cx-border-strong)] bg-[var(--cx-surface)] px-3 text-xs font-semibold text-[var(--cx-accent)] transition-colors hover:bg-[var(--cx-accent-soft)]"
                      >
                        Track a ticket
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectMainAction('help')}
                        className="h-10 rounded-xl border border-[var(--cx-border-strong)] bg-[var(--cx-surface)] px-3 text-xs font-semibold text-[var(--cx-fg)] transition-colors hover:bg-[var(--cx-surface-alt)]"
                      >
                        Get help
                      </button>
                    </div>
                  </div>
                )
              )}

              {step === 'help_topic' && (
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setListMenu({
                        title: 'Choose a help topic',
                        options: CHAT_HELP_TOPICS.map((t) => ({ id: t.id, label: t.label })),
                        onSelect: (id) => {
                          const topic = CHAT_HELP_TOPICS.find((t) => t.id === id)
                          setListMenu(null)
                          if (!topic) return
                          appendMessages(
                            { sender: 'user', text: topic.label },
                            { sender: 'bot', text: topic.body, meta: topic.title },
                          )
                        },
                      })
                    }
                    className="inline-flex h-10 w-full items-center justify-between rounded-xl border border-[var(--cx-border-strong)] bg-[var(--cx-surface)] px-4 text-xs font-semibold text-[var(--cx-accent)] hover:bg-[var(--cx-accent-soft)]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <HelpCircle className="size-4" aria-hidden />
                      Choose an option
                    </span>
                    <ChevronDown className="size-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => goToStep('welcome', false)}
                    className="h-9 rounded-xl bg-[var(--cx-surface-alt)] px-4 text-xs font-semibold text-[var(--cx-fg)] hover:opacity-90"
                  >
                    Back to menu
                  </button>
                </div>
              )}

              {step === 'track_list' && (
                <div className="flex flex-col gap-2">
                  {!isStudentSignedIn ? (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false)
                        router.push('/login?role=student&next=%2Fstudent%3Fchat%3D1')
                      }}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[var(--cx-accent)] px-4 text-xs font-bold text-[var(--cx-on-accent)] hover:bg-[var(--cx-accent-hover)]"
                    >
                      Sign in as Student
                    </button>
                  ) : myTickets.length > 0 ? (
                    <div className="max-h-36 space-y-1.5 overflow-y-auto">
                      {myTickets.slice(0, 6).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => handleTrackTicket(t.id)}
                          className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--cx-border)] bg-[var(--cx-bg)] px-3 py-2 text-left text-xs transition-colors hover:border-[var(--cx-accent)] hover:bg-[var(--cx-accent-soft)]"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-[11px] font-bold text-[var(--cx-accent)]">{t.id}</span>
                            <p className="truncate font-semibold text-[var(--cx-fg)]">{t.title}</p>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--cx-panel)] px-2 py-0.5 text-[10px] font-semibold text-[var(--cx-fg)]">
                            {t.status.replace('_', ' ')}
                            <ExternalLink className="size-3" aria-hidden />
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSelectMainAction('report')}
                      className="h-10 rounded-xl bg-[var(--cx-accent)] px-4 text-xs font-bold text-[var(--cx-on-accent)] hover:bg-[var(--cx-accent-hover)]"
                    >
                      Report an issue
                    </button>
                  )}
                </div>
              )}

              {step === 'location_check' && (
                <div className="flex flex-col gap-2">
                  {!isStudentSignedIn ? (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false)
                        router.push('/login?role=student&next=%2Fstudent%3Fchat%3D1')
                      }}
                      className="h-10 rounded-xl bg-[var(--cx-accent)] px-4 text-xs font-bold text-[var(--cx-on-accent)] hover:bg-[var(--cx-accent-hover)]"
                    >
                      Sign in as Student
                    </button>
                  ) : (
                    <>
                      {locError && (
                        <div className="space-y-2">
                          <div
                            role="alert"
                            className="flex items-start gap-2 rounded-xl border border-[var(--cx-err-fg)]/30 bg-[var(--cx-err-bg)] px-3 py-2 text-[11px] text-[var(--cx-err-fg)]"
                          >
                            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                            <span>{locError}</span>
                          </div>
                          {locState === 'permission_blocked' && <LocationPermissionHelp />}
                        </div>
                      )}
                      <button
                        type="button"
                        disabled={locState === 'checking'}
                        onClick={() => void handleCheckCampusLocation()}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[var(--cx-accent)] px-4 text-xs font-bold text-[var(--cx-on-accent)] transition-colors hover:bg-[var(--cx-accent-hover)] disabled:opacity-60"
                      >
                        {locState === 'checking' ? (
                          <>
                            <Loader2 className="size-3.5 animate-spin" aria-hidden />
                            Checking campus location…
                          </>
                        ) : locError ? (
                          <>
                            <RotateCcw className="size-3.5" aria-hidden />
                            Retry location check
                          </>
                        ) : (
                          <>
                            <MapPin className="size-3.5" aria-hidden />
                            Use my current location
                          </>
                        )}
                      </button>
                    </>
                  )}
                </div>
              )}

              {step === 'category' && (
                <button
                  type="button"
                  onClick={() =>
                    setListMenu({
                      title: 'Select issue category',
                      options: CHAT_CATEGORIES.map((c) => ({ id: c.id, label: c.label })),
                      onSelect: (id) => handleSelectCategory(id as ChatCategoryId),
                    })
                  }
                  className="inline-flex h-10 w-full items-center justify-between rounded-xl bg-[var(--cx-accent)] px-4 text-xs font-bold text-[var(--cx-on-accent)] hover:bg-[var(--cx-accent-hover)]"
                >
                  <span>Choose an option</span>
                  <ChevronDown className="size-4" aria-hidden />
                </button>
              )}

              {step === 'problem' && activeCategory && (
                <button
                  type="button"
                  onClick={() =>
                    setListMenu({
                      title: `${activeCategory.label} problems`,
                      options: activeCategory.problems.map((p) => ({ id: p.id, label: p.label })),
                      onSelect: (id) => handleSelectProblem(id),
                    })
                  }
                  className="inline-flex h-10 w-full items-center justify-between rounded-xl bg-[var(--cx-accent)] px-4 text-xs font-bold text-[var(--cx-on-accent)] hover:bg-[var(--cx-accent-hover)]"
                >
                  <span>Choose an option</span>
                  <ChevronDown className="size-4" aria-hidden />
                </button>
              )}

              {step === 'problem_other_text' && (
                <form onSubmit={handleSubmitOtherText} className="flex gap-2">
                  <input
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="Describe the problem briefly..."
                    autoFocus
                    className="h-10 flex-1 rounded-xl border border-[var(--cx-border-strong)] bg-[var(--cx-surface)] px-3 text-xs text-[var(--cx-fg)] placeholder:text-[var(--cx-muted)] outline-none focus:border-[var(--cx-accent)] focus:ring-2 focus:ring-[var(--cx-accent)]/20"
                  />
                  <button
                    type="submit"
                    disabled={textInput.trim().length < 3}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[var(--cx-accent)] px-4 text-xs font-bold text-[var(--cx-on-accent)] hover:bg-[var(--cx-accent-hover)] disabled:opacity-50"
                  >
                    <Send className="size-3.5" aria-hidden />
                    Next
                  </button>
                </form>
              )}

              {step === 'follow_up' && activeFollowUp && (
                <button
                  type="button"
                  onClick={() =>
                    setListMenu({
                      title: activeFollowUp.question,
                      options: activeFollowUp.options.map((o) => ({ id: o.id, label: o.label })),
                      onSelect: (id) => handleSelectFollowUp(id),
                    })
                  }
                  className="inline-flex h-10 w-full items-center justify-between rounded-xl bg-[var(--cx-accent)] px-4 text-xs font-bold text-[var(--cx-on-accent)] hover:bg-[var(--cx-accent-hover)]"
                >
                  <span>Choose an option</span>
                  <ChevronDown className="size-4" aria-hidden />
                </button>
              )}

              {step === 'building' && (
                <button
                  type="button"
                  onClick={() =>
                    setListMenu({
                      title: 'Select campus building',
                      options: getBuildingsForCategory(draft.categoryId).map((b) => ({ id: b, label: b })),
                      onSelect: (b) => handleSelectBuilding(b),
                    })
                  }
                  className="inline-flex h-10 w-full items-center justify-between rounded-xl bg-[var(--cx-accent)] px-4 text-xs font-bold text-[var(--cx-on-accent)] hover:bg-[var(--cx-accent-hover)]"
                >
                  <span>Choose an option</span>
                  <ChevronDown className="size-4" aria-hidden />
                </button>
              )}

              {step === 'room' && (
                <div className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <input
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder="e.g. Floor 2, Room 214, Near lift"
                      className="h-10 flex-1 rounded-xl border border-[var(--cx-border-strong)] bg-[var(--cx-surface)] px-3 text-xs text-[var(--cx-fg)] placeholder:text-[var(--cx-muted)] outline-none focus:border-[var(--cx-accent)] focus:ring-2 focus:ring-[var(--cx-accent)]/20"
                    />
                    <button
                      type="button"
                      onClick={() => handleSubmitRoom(false)}
                      disabled={!textInput.trim()}
                      className="h-10 rounded-xl bg-[var(--cx-accent)] px-4 text-xs font-bold text-[var(--cx-on-accent)] hover:bg-[var(--cx-accent-hover)] disabled:opacity-50"
                    >
                      Save
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSubmitRoom(true)}
                    className="h-9 rounded-xl border border-[var(--cx-border)] bg-[var(--cx-surface-alt)] px-3 text-xs font-semibold text-[var(--cx-fg)] hover:opacity-90"
                  >
                    Not sure / Skip
                  </button>
                </div>
              )}

              {step === 'media_or_note' && (
                <div className="flex flex-col gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageSelect}
                    className="hidden"
                  />
                  {submitError && (
                    <p
                      role="alert"
                      className="rounded-xl bg-[var(--cx-err-bg)] px-3 py-1.5 text-[11px] font-medium text-[var(--cx-err-fg)]"
                    >
                      {submitError}
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--cx-border-strong)] bg-[var(--cx-surface)] px-3 text-xs font-semibold text-[var(--cx-accent)] hover:bg-[var(--cx-accent-soft)]"
                    >
                      <Camera className="size-3.5" aria-hidden />
                      {draft.imageName ? 'Replace photo' : 'Attach photo'}
                    </button>
                    {draft.imageName && (
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        className="inline-flex h-9 items-center gap-1 rounded-xl bg-[var(--cx-err-bg)] px-2.5 text-xs font-semibold text-[var(--cx-err-fg)]"
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                        Remove photo
                      </button>
                    )}
                    <input
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder="Optional note..."
                      className="h-9 min-w-0 flex-1 rounded-xl border border-[var(--cx-border-strong)] bg-[var(--cx-surface)] px-3 text-xs text-[var(--cx-fg)] placeholder:text-[var(--cx-muted)] outline-none focus:border-[var(--cx-accent)]"
                    />
                  </div>
                  {draft.imageDataUrl && evidenceState.status === 'error' ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => void runChatEvidenceReview(activeEvidenceDraft, evidenceDraftSignature)}
                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--cx-border-strong)] bg-[var(--cx-surface)] px-3 text-xs font-semibold text-[var(--cx-accent)] hover:bg-[var(--cx-accent-soft)]"
                      >
                        <RefreshCw className="size-3.5" aria-hidden />
                        Retry
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleFinishMediaAndPrepareStaff(false)}
                        className="h-10 rounded-xl bg-[var(--cx-accent)] px-3 text-xs font-bold text-[var(--cx-on-accent)] hover:bg-[var(--cx-accent-hover)]"
                      >
                        Continue for staff review
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleFinishMediaAndPrepareStaff(false)}
                      className="h-10 rounded-xl bg-[var(--cx-accent)] px-4 text-xs font-bold text-[var(--cx-on-accent)] hover:bg-[var(--cx-accent-hover)]"
                    >
                      {draft.imageDataUrl
                        ? evidenceState.status === 'ready' && evidenceState.signature === evidenceDraftSignature
                          ? 'Continue'
                          : 'Continue for staff review'
                        : textInput.trim()
                          ? 'Continue'
                          : 'Skip & Continue'}
                    </button>
                  )}
                </div>
              )}

              {(step === 'staff_choice' || step === 'routing_changed_staff') && (
                <div className="flex flex-col gap-2">
                  {(triageError || submitError) && (
                    <p
                      role="alert"
                      className="rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3 py-2 text-[11px] font-medium text-[#F87171]"
                    >
                      {triageError || submitError}
                    </p>
                  )}
                  {routingChangedFrom && draft.analysis && (
                    <p className="rounded-xl border border-[#303C32] bg-[#111714] px-3 py-2 text-[11px] text-[#F5F5ED]">
                      Routing updated from <strong>{routingChangedFrom}</strong> to{' '}
                      <strong>{draft.analysis.department}</strong>. Pick a staff member or use automatic assignment.
                    </p>
                  )}

                  {staffLoading ? (
                    <div className="flex items-center justify-center gap-2 py-3 text-xs text-[#A3ACA5]">
                      <Loader2 className="size-3.5 animate-spin text-[#D5F64A]" aria-hidden />
                      Loading eligible staff…
                    </div>
                  ) : (
                    <div role="radiogroup" aria-label="Choose staff assignment" className="max-h-48 space-y-1.5 overflow-y-auto pr-0.5">
                      {/* Recommended Auto-Assignment First */}
                      <button
                        type="button"
                        role="radio"
                        aria-checked={draft.assignmentMode === 'auto'}
                        onClick={() => {
                          const next: ChatDraft = {
                            ...draft,
                            assignmentMode: 'auto',
                            selectedStaffId: proposedAutoStaff?.id,
                            selectedStaffName: proposedAutoStaff?.name,
                            selectedStaffRole: proposedAutoStaff?.roleLabel,
                          }
                          setDraft(next)
                          appendMessages({
                            sender: 'user',
                            text: proposedAutoStaff
                              ? `Choose for me — Recommended (${proposedAutoStaff.name})`
                              : 'Choose for me — Recommended (Department handoff)',
                          })
                          if (step === 'routing_changed_staff' && next.analysis) {
                            setRoutingChangedFrom(null)
                            goToStep('review', false)
                          } else {
                            void runAutomatedTriageAndReview(next)
                          }
                        }}
                        className={cn(
                          'flex w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs transition-colors',
                          draft.assignmentMode === 'auto'
                            ? 'border-[#D5F64A] bg-[#D5F64A]/10 text-[#F5F5ED]'
                            : 'border-[#303C32] bg-[#111714] text-[#F5F5ED] hover:border-[#D5F64A]/60',
                        )}
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#D5F64A]">Choose for me — Recommended</p>
                          <p className="truncate text-[11px] text-[#A3ACA5]">
                            {proposedAutoStaff ? `${proposedAutoStaff.name} · ${proposedAutoStaff.roleLabel}` : 'Automatic department assignment'}
                          </p>
                        </div>
                        <span
                          className={cn(
                            'flex size-4 shrink-0 items-center justify-center rounded-full border',
                            draft.assignmentMode === 'auto' ? 'border-[#D5F64A] bg-[#D5F64A]' : 'border-[#303C32]',
                          )}
                        >
                          {draft.assignmentMode === 'auto' && <span className="size-1.5 rounded-full bg-[#111714]" />}
                        </span>
                      </button>

                      {/* Eligible Individual Staff Rows */}
                      {staffOptions.map((s) => {
                        const isSelected = draft.assignmentMode === 'manual' && draft.selectedStaffId === s.id
                        return (
                          <button
                            key={s.id}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() => {
                              const next: ChatDraft = {
                                ...draft,
                                assignmentMode: 'manual',
                                selectedStaffId: s.id,
                                selectedStaffName: s.name,
                                selectedStaffRole: s.roleLabel,
                              }
                              setDraft(next)
                              appendMessages({ sender: 'user', text: `Assign to ${s.name}` })
                              if (step === 'routing_changed_staff' && next.analysis) {
                                setRoutingChangedFrom(null)
                                goToStep('review', false)
                              } else {
                                void runAutomatedTriageAndReview(next)
                              }
                            }}
                            className={cn(
                              'flex w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition-colors',
                              isSelected
                                ? 'border-[#D5F64A] bg-[#D5F64A]/10 text-[#F5F5ED]'
                                : 'border-[#303C32] bg-[#111714] text-[#F5F5ED] hover:border-[#D5F64A]/50',
                            )}
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold">{s.name}</p>
                              <p className="truncate text-[11px] text-[#A3ACA5]">{s.roleLabel}</p>
                            </div>
                            <span
                              className={cn(
                                'flex size-4 shrink-0 items-center justify-center rounded-full border',
                                isSelected ? 'border-[#D5F64A] bg-[#D5F64A]' : 'border-[#303C32]',
                              )}
                            >
                              {isSelected && <span className="size-1.5 rounded-full bg-[#111714]" />}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {step === 'analyzing' && (
                <div className="flex items-center justify-center gap-2 py-2 text-xs font-semibold text-[#D5F64A]">
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Running automated review…
                </div>
              )}

              {step === 'submitted' && draft.confirmedTicketId && (
                <button
                  type="button"
                  onClick={handleStartOver}
                  className="h-9 w-full rounded-xl border border-[#303C32] bg-[#111714] px-3 text-xs font-semibold text-[#F5F5ED] hover:border-[#D5F64A]/50"
                >
                  Start another conversation
                </button>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  )
}
