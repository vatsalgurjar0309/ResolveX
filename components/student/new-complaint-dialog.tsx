'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  Languages,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  Route,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { campusBuildings, type PhotoEvidenceAnalysis, type TriageAnalysis, type VoiceLanguage } from '@/lib/types'
import { PriorityLabel } from '@/components/cas-ui'
import { AiAnalysisPipeline } from '@/components/ai-decision-engine'
import { EmergencySecurityNotice, LocationPermissionHelp } from '@/components/student/verify-campus-location'
import {
  ApiActionError,
  isLocationErrorCode,
  mapServerLocationCodeToState,
  requestFreshBrowserLocation,
  type CampusLocationSample,
  type LocationCheckState,
} from '@/lib/campus-location'

const inputClass =
  'h-10 w-full rounded-lg border border-input bg-card px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-3 focus:ring-primary/15'

interface SpeechRecognitionAlternativeLike {
  transcript: string
}
interface SpeechRecognitionResultLike {
  isFinal: boolean
  0: SpeechRecognitionAlternativeLike
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>
}
interface SpeechRecognitionInstance {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: SpeechRecognitionEventLike) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

const voiceSamples: Record<VoiceLanguage, { title: string; details: string; building: string; room: string }> = {
  'en-IN': {
    title: 'Sparking electric socket near study table',
    details: 'Strong burning plastic smell and sparks whenever AC stabilizer turns on.',
    building: 'Hostel Block C',
    room: 'Room 308',
  },
  'hi-IN': {
    title: 'हॉस्टल बी में पानी की टंकी से लगातार पानी लीक हो रहा है',
    details: 'बाथरूम के बाहर कॉरिडोर में पानी भर गया है और फिसलन हो रही है।',
    building: 'Hostel Block B',
    room: 'Floor 2 Washroom',
  },
}

export function NewComplaintDialog({
  open,
  initialEmergency = false,
  onClose,
  onSwitchToVoice,
  onSubmitComplaint,
}: {
  open: boolean
  initialEmergency?: boolean
  onClose: () => void
  onSwitchToVoice?: () => void
  onSubmitComplaint: (payload: {
    title: string
    description: string
    location: string
    building: string
    isEmergency: boolean
    voiceUsed: boolean
    imageDataUrl?: string
    imageName?: string
    evidenceReviewToken?: string
    locationCheck: CampusLocationSample
    analysis: TriageAnalysis & { similarReportsCount?: number; estimatedImpactStudents?: number }
  }) => void | Promise<void>
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const evidenceAbortRef = useRef<AbortController | null>(null)
  const latestEvidenceSigRef = useRef<string>('')
  const prevImageRef = useRef<string | undefined>(undefined)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [building, setBuilding] = useState<string>(campusBuildings[0])
  const [roomDetail, setRoomDetail] = useState('')
  const [isEmergency, setIsEmergency] = useState(initialEmergency)
  const [voiceLang, setVoiceLang] = useState<VoiceLanguage>('en-IN')
  const [listening, setListening] = useState(false)
  const [voiceUsed, setVoiceUsed] = useState(false)
  const [voiceHint, setVoiceHint] = useState<string | null>(null)
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>()
  const [imageName, setImageName] = useState<string | undefined>()
  const [evidenceState, setEvidenceState] = useState<
    | { status: 'idle' }
    | { status: 'checking'; signature: string }
    | { status: 'ready'; signature: string; review: PhotoEvidenceAnalysis; token: string }
    | { status: 'error'; signature: string; message: string }
  >({ status: 'idle' })
  const [analysis, setAnalysis] = useState<TriageAnalysis | null>(null)
  const [analyzingStep, setAnalyzingStep] = useState(0)
  const [isAnalyzingView, setIsAnalyzingView] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmLocationState, setConfirmLocationState] = useState<LocationCheckState>('idle')

  useEffect(() => {
    setIsEmergency(initialEmergency)
  }, [initialEmergency])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop()
      evidenceAbortRef.current?.abort()
    }
  }, [])

  function resetAll() {
    recognitionRef.current?.stop()
    evidenceAbortRef.current?.abort()
    latestEvidenceSigRef.current = ''
    prevImageRef.current = undefined
    setListening(false)
    setTitle('')
    setDescription('')
    setBuilding(campusBuildings[0])
    setRoomDetail('')
    setIsEmergency(initialEmergency)
    setVoiceUsed(false)
    setVoiceHint(null)
    setImageDataUrl(undefined)
    setImageName(undefined)
    setEvidenceState({ status: 'idle' })
    setAnalysis(null)
    setAnalyzingStep(0)
    setIsAnalyzingView(false)
    setError(null)
    setLoading(false)
    setConfirmLocationState('idle')
  }

  function handleClose() {
    resetAll()
    onClose()
  }

  function toggleVoiceCapture() {
    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
      return
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance
    }
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition

    if (!SpeechRec) {
      // Seamless browser fallback so Hindi/English voice complaint works even in unsupported browsers
      const sample = voiceSamples[voiceLang]
      setTitle(sample.title)
      setDescription(sample.details)
      setBuilding(sample.building)
      setRoomDetail(sample.room)
      setVoiceUsed(true)
      setVoiceHint(
        voiceLang === 'hi-IN'
          ? 'Browser mic API unavailable — loaded sample Hindi (hi-IN) voice transcript.'
          : 'Browser mic API unavailable — loaded sample English (en-IN) voice transcript.',
      )
      return
    }

    try {
      const rec = new SpeechRec()
      rec.lang = voiceLang
      rec.continuous = true
      rec.interimResults = true
      rec.onresult = (event) => {
        let transcript = ''
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript + ' '
        }
        const cleaned = transcript.trim()
        if (cleaned) {
          setVoiceUsed(true)
          setDescription(cleaned)
          if (!title.trim()) {
            setTitle(cleaned.slice(0, 90))
          }
        }
      }
      rec.onerror = (ev) => {
        setListening(false)
        setVoiceHint(`Voice capture error (${ev.error}). You can use the sample voice button or type directly.`)
      }
      rec.onend = () => setListening(false)

      recognitionRef.current = rec
      rec.start()
      setListening(true)
      setVoiceHint(voiceLang === 'hi-IN' ? 'Listening in हिन्दी (hi-IN)… Speak now.' : 'Listening in English (en-IN)… Speak now.')
    } catch {
      setListening(false)
      setVoiceHint('Could not start microphone. Try sample voice transcript below.')
    }
  }

  function applySampleVoice() {
    const sample = voiceSamples[voiceLang]
    setTitle(sample.title)
    setDescription(sample.details)
    setBuilding(sample.building)
    setRoomDetail(sample.room)
    setVoiceUsed(true)
    setVoiceHint(`Loaded ${voiceLang === 'hi-IN' ? 'Hindi (हिन्दी)' : 'English'} voice complaint sample.`)
  }

  function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Unsupported photo format. Please upload a JPEG, PNG, or WebP image.')
      e.target.value = ''
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Image must be 2 MB or smaller.')
      e.target.value = ''
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result)
        setImageName(file.name)
        setError(null)
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const combinedLocation = roomDetail.trim() ? `${building} · ${roomDetail.trim()}` : building
  const hasMeaningfulReportText = title.trim().length >= 3 || description.trim().length >= 3

  const evidenceDraftSignature = useMemo(() => {
    if (!imageDataUrl) return ''
    const normTitle = title.trim() || description.trim().slice(0, 120)
    const normDesc = description.trim() || normTitle
    return `${imageDataUrl.length}:${imageDataUrl.slice(0, 64)}:${imageDataUrl.slice(-32)}|${normTitle}|${normDesc}|${combinedLocation}|${building}`
  }, [imageDataUrl, title, description, combinedLocation, building])

  const runEvidenceReview = useCallback(
    async (
      targetSig: string,
      payload: {
        imageDataUrl: string
        title: string
        description: string
        location: string
        building: string
      },
    ) => {
      evidenceAbortRef.current?.abort()
      const controller = new AbortController()
      evidenceAbortRef.current = controller
      latestEvidenceSigRef.current = targetSig
      setEvidenceState({ status: 'checking', signature: targetSig })

      try {
        const res = await fetch('/api/campus/evidence/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify(payload),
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
            message: json?.error || 'AI photo review is unavailable. Your photo will be sent to staff when you submit.',
          })
          return
        }

        setEvidenceState({
          status: 'ready',
          signature: targetSig,
          review: json.review,
          token: json.reviewToken,
        })
      } catch (err) {
        if (controller.signal.aborted || latestEvidenceSigRef.current !== targetSig) {
          return
        }
        setEvidenceState({
          status: 'error',
          signature: targetSig,
          message:
            err instanceof Error && err.message
              ? 'AI photo review is unavailable. Your photo will be sent to staff when you submit.'
              : 'AI photo review is unavailable. Your photo will be sent to staff when you submit.',
        })
      }
    },
    [],
  )

  useEffect(() => {
    if (!imageDataUrl || !hasMeaningfulReportText) {
      evidenceAbortRef.current?.abort()
      latestEvidenceSigRef.current = ''
      prevImageRef.current = imageDataUrl
      setEvidenceState({ status: 'idle' })
      return
    }

    const imageChanged = prevImageRef.current !== imageDataUrl
    prevImageRef.current = imageDataUrl

    // Invalidate previous verdict immediately when report text or photo changes
    latestEvidenceSigRef.current = evidenceDraftSignature
    setEvidenceState((curr) => {
      if (curr.status !== 'idle' && curr.signature !== evidenceDraftSignature) {
        return { status: 'idle' }
      }
      return curr
    })

    const delayMs = imageChanged ? 120 : 600
    const timer = window.setTimeout(() => {
      void runEvidenceReview(evidenceDraftSignature, {
        imageDataUrl,
        title: title.trim(),
        description: description.trim(),
        location: combinedLocation,
        building,
      })
    }, delayMs)

    return () => {
      window.clearTimeout(timer)
    }
  }, [imageDataUrl, hasMeaningfulReportText, title, description, combinedLocation, building, evidenceDraftSignature, runEvidenceReview])

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault()
    if (title.trim().length < 3) {
      setError('Please enter a brief issue summary (at least 3 characters).')
      return
    }
    setError(null)
    setLoading(true)
    setIsAnalyzingView(true)
    setAnalyzingStep(0)
    try {
      const fetchPromise = fetch('/api/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          location: combinedLocation,
          details: description.trim(),
          isEmergency,
          languageHint: voiceLang,
          imageName,
        }),
      })

      await new Promise((r) => setTimeout(r, 240))
      setAnalyzingStep(1)

      const [res] = await Promise.all([fetchPromise, new Promise((r) => setTimeout(r, 260))])
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'AI analysis failed.')

      setAnalyzingStep(2)
      await new Promise((r) => setTimeout(r, 240))
      setAnalyzingStep(3)
      await new Promise((r) => setTimeout(r, 240))
      setAnalyzingStep(4)
      await new Promise((r) => setTimeout(r, 240))
      setAnalyzingStep(5)
      await new Promise((r) => setTimeout(r, 220))

      setAnalysis(data)
      setIsAnalyzingView(false)
    } catch (err) {
      setIsAnalyzingView(false)
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  async function handleConfirm() {
    if (!analysis || loading) return
    setLoading(true)
    setError(null)
    setConfirmLocationState('checking')
    try {
      const locResult = await requestFreshBrowserLocation()
      if (!locResult.ok) {
        setConfirmLocationState(locResult.state)
        setError(locResult.error)
        return
      }

      setConfirmLocationState('on_campus')
      const activeEvidenceToken =
        imageDataUrl && evidenceState.status === 'ready' && evidenceState.signature === evidenceDraftSignature
          ? evidenceState.token
          : undefined
      await onSubmitComplaint({
        title: title.trim(),
        description: description.trim() || title.trim(),
        location: combinedLocation,
        building,
        isEmergency: isEmergency || analysis.isEmergency,
        voiceUsed,
        imageDataUrl,
        imageName,
        evidenceReviewToken: activeEvidenceToken,
        locationCheck: locResult.sample,
        analysis,
      })
      resetAll()
    } catch (err) {
      if (err instanceof ApiActionError && isLocationErrorCode(err.code)) {
        setConfirmLocationState(mapServerLocationCodeToState(err.code))
      } else {
        setConfirmLocationState('service_error')
      }
      setError(err instanceof Error ? err.message : 'Could not submit complaint. Please retry.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={handleClose}
      aria-labelledby="new-complaint-title"
      className="m-auto w-[calc(100%-1.5rem)] max-w-2xl rounded-2xl border bg-card p-0 text-foreground shadow-editorial backdrop:bg-black/45"
    >
      {/* Modal Header */}
      <div
        className={cn(
          'flex items-start justify-between gap-4 border-b px-6 py-5 sm:px-8',
          isEmergency ? 'bg-danger-soft/70' : 'bg-surface/60',
        )}
      >
        <div className="flex flex-col gap-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-copper uppercase">
            <Sparkles className="size-3.5" aria-hidden />
            {analysis ? 'Step 2 · AI Complaint Analysis' : 'Step 1 · Submit Campus Complaint'}
          </span>
          <h2 id="new-complaint-title" className="font-serif text-2xl font-semibold tracking-tight">
            {analysis ? 'Review AI Routing & SLA Prediction' : isEmergency ? 'Emergency SOS Complaint' : 'Report a Campus Issue'}
          </h2>
        </div>
        <button
          type="button"
          onClick={handleClose}
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-card hover:text-foreground"
        >
          <X className="size-4" aria-hidden />
          <span className="sr-only">Close</span>
        </button>
      </div>

      {onSwitchToVoice && !analysis && !isAnalyzingView && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-accent-soft/35 px-6 py-3 sm:px-8">
          <p className="text-xs text-muted-foreground">
            Prefer talking naturally without filling fields?
          </p>
          <button
            type="button"
            onClick={() => {
              handleClose()
              onSwitchToVoice()
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <Mic className="size-3.5 text-[#f2be9a]" aria-hidden />
            Talk To Resolvex
          </button>
        </div>
      )}

      {isAnalyzingView ? (
        <div className="flex flex-col gap-5 p-6 sm:p-8">
          <div className="flex flex-col gap-1">
            <p className="font-serif text-lg font-semibold">Running AI Decision Pipeline</p>
            <p className="text-xs text-muted-foreground">
              Classifying incident, detecting urgency risk, identifying department, and matching similar cases.
            </p>
          </div>
          <AiAnalysisPipeline completedSteps={analyzingStep} running={loading} result={analysis} compact />
        </div>
      ) : analysis ? (
        <div className="flex flex-col gap-5 p-6 sm:p-8">
          <div className="overflow-hidden rounded-xl border">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-primary px-5 py-4 text-primary-foreground">
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-primary-foreground/70 uppercase">
                  <Route className="size-3.5 text-[#d4895c]" aria-hidden />
                  ResolveX Recommended Department &amp; Owner
                </p>
                <p className="mt-0.5 font-serif text-xl font-semibold">
                  {analysis.displayDepartment ?? analysis.department}
                </p>
                <p className="text-xs text-primary-foreground/80">Assigned Officer: {analysis.owner}</p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-primary-foreground/70 uppercase">Est. Resolution</p>
                <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#f2be9a]">
                  <Clock className="size-3.5" aria-hidden />
                  {analysis.estimatedResolutionText}
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-2 divide-x border-b text-sm sm:grid-cols-4">
              <div className="flex flex-col gap-1 px-4 py-3">
                <dt className="text-[11px] text-muted-foreground uppercase">Urgency</dt>
                <dd>
                  <PriorityLabel priority={analysis.priority} pill />
                </dd>
              </div>
              <div className="flex flex-col gap-1 px-4 py-3">
                <dt className="text-[11px] text-muted-foreground uppercase">Classification</dt>
                <dd className="text-xs font-semibold">{analysis.category}</dd>
              </div>
              <div className="flex flex-col gap-1 px-4 py-3">
                <dt className="text-[11px] text-muted-foreground uppercase">Escalation</dt>
                <dd className="text-xs font-semibold">
                  {analysis.escalationLevel ?? (analysis.isEmergency ? 'Immediate' : `${analysis.slaHours}h SLA`)}
                </dd>
              </div>
              <div className="flex flex-col gap-1 px-4 py-3">
                <dt className="text-[11px] text-muted-foreground uppercase">Similar / Confidence</dt>
                <dd className="font-mono text-xs font-semibold">
                  {analysis.similarReportsCount ?? 0} cases · {Math.round(analysis.confidence * 100)}%
                </dd>
              </div>
            </dl>

            <div className="flex flex-col gap-2 px-5 py-4">
              <p className="text-sm font-medium">{analysis.executiveSummary ?? analysis.summary}</p>
              <p className="text-xs leading-relaxed text-muted-foreground">{analysis.reasoning}</p>
              {analysis.recommendedAction && (
                <div className="mt-2 rounded-xl bg-surface/65 px-4 py-3 text-xs">
                  <span className="font-semibold text-copper uppercase">Recommended Action: </span>
                  <span className="text-foreground">{analysis.recommendedAction}</span>
                </div>
              )}
            </div>
          </div>

          {imageDataUrl && (
            <div className="flex items-center justify-between gap-3 rounded-xl border bg-surface/50 px-4 py-3 text-xs">
              <div className="flex items-center gap-2.5">
                <Camera className="size-4 shrink-0 text-copper" aria-hidden />
                <span>
                  Photo attachment: <strong>{imageName ?? 'Attached photo'}</strong>
                </span>
              </div>
              {evidenceState.status === 'ready' && evidenceState.signature === evidenceDraftSignature ? (
                <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success">
                  {evidenceState.review.relevance} · {evidenceState.review.imageIntegrity}
                </span>
              ) : (
                <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                  Awaiting staff review
                </span>
              )}
            </div>
          )}

          {(analysis.isEmergency || analysis.emergencyKeywords.length > 0) && (
            <div className="flex flex-col gap-2 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3.5 text-danger">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide">
                <ShieldAlert className="size-4 shrink-0" aria-hidden />
                Emergency Keywords Detected · Priority Escalation Active
              </p>
              <div className="flex flex-wrap gap-1.5">
                {analysis.emergencyKeywords.map((kw) => (
                  <span key={kw} className="rounded-md bg-white/80 px-2 py-0.5 text-xs font-semibold text-danger">
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          )}

          {analysis.selfHelp.length > 0 && (
            <div className="rounded-xl border border-copper/25 bg-accent-soft/60 px-4 py-3.5">
              <p className="text-xs font-semibold tracking-wider text-copper uppercase">Safety & Interim Advice</p>
              <ul className="mt-2 flex flex-col gap-1.5">
                {analysis.selfHelp.map((tip) => (
                  <li key={tip} className="flex items-start gap-2 text-xs leading-relaxed text-foreground">
                    <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-copper" />
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(isEmergency || analysis.isEmergency) && <EmergencySecurityNotice />}

          {error && (
            <div className="flex flex-col gap-2">
              <p role="alert" className="rounded-lg bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
                {error}
              </p>
              {confirmLocationState === 'permission_blocked' && <LocationPermissionHelp />}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setError(null)
                setConfirmLocationState('idle')
                setAnalysis(null)
              }}
              className="inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium hover:bg-surface disabled:opacity-60"
            >
              <ArrowLeft className="size-4" aria-hidden />
              Edit Complaint
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleConfirm}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
              {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {loading
                ? confirmLocationState === 'checking'
                  ? 'Verifying Location…'
                  : 'Dispatching…'
                : error
                  ? 'Retry Location & Submit'
                  : `Confirm & Dispatch to ${analysis.displayDepartment ?? analysis.department}`}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleAnalyze} className="flex flex-col gap-5 p-6 sm:p-8">
          {/* Emergency Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-background px-4 py-3">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className={cn('size-4', isEmergency ? 'text-danger' : 'text-muted-foreground')} aria-hidden />
              <div>
                <p className="text-xs font-semibold">Emergency Priority Flag</p>
                <p className="text-[11px] text-muted-foreground">Fire, electrical shock/sparks, lift entrapment, or security threat</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isEmergency}
              onClick={() => setIsEmergency((v) => !v)}
              className={cn(
                'rounded-full px-3.5 py-1 text-xs font-semibold transition-colors',
                isEmergency ? 'bg-danger text-white' : 'border bg-card text-muted-foreground hover:text-foreground',
              )}
            >
              {isEmergency ? 'EMERGENCY ON' : 'Normal Priority'}
            </button>
          </div>

          {isEmergency && <EmergencySecurityNotice />}

          {/* Voice Complaint Bar (Hindi / English) */}
          <div className="flex flex-col gap-3 rounded-xl border bg-surface/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <Languages className="size-4 text-copper" aria-hidden />
                Voice Complaint Option (Hindi / English)
              </span>
              <div className="flex rounded-lg border bg-card p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setVoiceLang('en-IN')}
                  className={cn(
                    'rounded-md px-2.5 py-1 font-medium',
                    voiceLang === 'en-IN' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
                  )}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceLang('hi-IN')}
                  className={cn(
                    'rounded-md px-2.5 py-1 font-medium',
                    voiceLang === 'hi-IN' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
                  )}
                >
                  हिन्दी (Hindi)
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleVoiceCapture}
                className={cn(
                  'inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-colors',
                  listening
                    ? 'animate-pulse bg-danger text-white'
                    : 'bg-primary text-primary-foreground hover:bg-primary/90',
                )}
              >
                {listening ? <MicOff className="size-3.5" aria-hidden /> : <Mic className="size-3.5" aria-hidden />}
                {listening ? 'Stop Recording' : `Speak in ${voiceLang === 'hi-IN' ? 'Hindi' : 'English'}`}
              </button>
              <button
                type="button"
                onClick={applySampleVoice}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border bg-card px-3 text-xs font-medium hover:bg-surface"
              >
                Try Sample {voiceLang === 'hi-IN' ? 'Hindi' : 'English'} Voice
              </button>
              {voiceUsed && (
                <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success">
                  Voice captured
                </span>
              )}
            </div>
            {voiceHint && <p className="text-xs text-muted-foreground">{voiceHint}</p>}
          </div>

          {/* Issue Title & Description */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="c-title" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Complaint Summary *
            </label>
            <input
              id="c-title"
              required
              minLength={3}
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                voiceLang === 'hi-IN'
                  ? 'उदा. हॉस्टल बी में पानी का पाइप लीक हो रहा है'
                  : 'e.g. Sparks from socket board or water cooler leaking'
              }
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="c-desc" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Detailed Description
            </label>
            <textarea
              id="c-desc"
              rows={3}
              maxLength={1500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe how severe the problem is, since when, and who is affected..."
              className={cn(inputClass, 'h-auto resize-none py-2.5 leading-relaxed')}
            />
          </div>

          {/* Location Selection */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="c-building" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Campus Building *
              </label>
              <select
                id="c-building"
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                className={inputClass}
              >
                {campusBuildings.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="c-room" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Floor / Room / Landmark
              </label>
              <input
                id="c-room"
                value={roomDetail}
                onChange={(e) => setRoomDetail(e.target.value)}
                placeholder="e.g. Floor 2 · Room 214"
                className={inputClass}
              />
            </div>
          </div>

          {/* Optional Photo Evidence & AI Photo Evidence Review */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Photo Evidence <span className="font-normal lowercase">(optional · JPEG, PNG, or WebP, max 2 MB)</span>
            </span>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Photos are sent for AI review — avoid including faces, IDs, or other personal details.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageUpload}
              className="hidden"
            />
            {imageDataUrl ? (
              <div className="flex flex-col gap-3 rounded-xl border bg-background p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img src={imageDataUrl} alt="Uploaded issue preview" className="size-14 rounded-lg border object-cover" />
                    <div>
                      <p className="text-xs font-semibold">{imageName ?? 'Attached photo'}</p>
                      <p className="text-[11px] text-muted-foreground">Optional attachment for AI &amp; staff inspection</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-surface"
                    >
                      <RefreshCw className="size-3" aria-hidden />
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        evidenceAbortRef.current?.abort()
                        latestEvidenceSigRef.current = ''
                        setImageDataUrl(undefined)
                        setImageName(undefined)
                        setEvidenceState({ status: 'idle' })
                        if (fileInputRef.current) fileInputRef.current.value = ''
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs text-danger hover:bg-danger-soft"
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                      Remove
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-border/60 bg-surface/55 p-3.5 text-xs">
                  {!hasMeaningfulReportText ? (
                    <p className="text-muted-foreground">Add a short issue description to check this photo.</p>
                  ) : evidenceState.status === 'checking' ? (
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 font-medium text-foreground">
                        <Loader2 className="size-3.5 animate-spin text-copper" aria-hidden />
                        Checking photo evidence…
                      </span>
                      <span className="text-[11px] text-muted-foreground">You can still submit anytime</span>
                    </div>
                  ) : evidenceState.status === 'ready' && evidenceState.signature === evidenceDraftSignature ? (
                    <div className="flex flex-col gap-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                            evidenceState.review.relevance === 'Supports the report'
                              ? 'bg-success-soft text-success'
                              : evidenceState.review.relevance === 'Partially supports the report'
                                ? 'bg-accent-soft text-copper'
                                : evidenceState.review.relevance === 'Doesn’t show the reported issue'
                                  ? 'bg-warning-soft text-warning'
                                  : 'bg-card text-muted-foreground',
                          )}
                        >
                          <Eye className="size-3" aria-hidden />
                          Relevance: {evidenceState.review.relevance}
                        </span>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                            evidenceState.review.imageIntegrity === 'No obvious signs of alteration'
                              ? 'bg-success-soft text-success'
                              : evidenceState.review.imageIntegrity === 'Possible alteration — staff review'
                                ? 'bg-warning-soft text-warning'
                                : 'bg-card text-muted-foreground',
                          )}
                        >
                          <ShieldCheck className="size-3" aria-hidden />
                          Image integrity: {evidenceState.review.imageIntegrity}
                        </span>
                      </div>

                      <p className="leading-relaxed text-foreground">
                        {evidenceState.review.reason || evidenceState.review.visibleObservations}
                      </p>

                      {evidenceState.review.suggestedNextStep && (
                        <p className="rounded-lg bg-card/85 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
                          <strong className="text-foreground">Suggestion:</strong>{' '}
                          {evidenceState.review.suggestedNextStep}
                        </p>
                      )}
                    </div>
                  ) : evidenceState.status === 'error' ? (
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-foreground">Continue for staff review</p>
                          <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                            Awaiting staff review
                          </span>
                        </div>
                        <p className="text-[11px] leading-relaxed text-muted-foreground">
                          AI photo review is unavailable. Your photo will be sent to staff when you submit.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void runEvidenceReview(evidenceDraftSignature, {
                            imageDataUrl,
                            title: title.trim(),
                            description: description.trim(),
                            location: combinedLocation,
                            building,
                          })
                        }
                        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border bg-card px-3 text-[11px] font-semibold hover:bg-surface"
                      >
                        <RefreshCw className="size-3" aria-hidden />
                        Retry
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="size-3.5 text-copper" aria-hidden />
                        Preparing photo evidence check…
                      </span>
                      <span className="text-[11px]">Optional — won&apos;t block submission</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-xl border border-dashed bg-background px-4 py-4 text-xs font-medium text-muted-foreground transition-colors hover:border-copper hover:bg-surface/60 hover:text-foreground"
              >
                <Camera className="size-4 text-copper" aria-hidden />
                <span>Upload photo of the issue</span>
                <Upload className="size-3.5" aria-hidden />
              </button>
            )}
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleClose}
              className="h-10 rounded-lg border px-4 text-sm font-medium hover:bg-surface"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className={cn(
                'inline-flex h-10 items-center gap-2 rounded-lg px-5 text-sm font-semibold text-white disabled:opacity-60',
                isEmergency ? 'bg-danger hover:bg-danger/90' : 'bg-primary hover:bg-primary/90',
              )}
            >
              {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {loading ? 'Analyzing with AI…' : 'Analyze & Route Complaint'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  )
}
