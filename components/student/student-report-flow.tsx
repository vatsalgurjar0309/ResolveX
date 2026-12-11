'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  PencilLine,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { SharedEvidenceReview } from '@/components/student/shared-evidence-review'
import {
  campusBuildings,
  type Complaint,
  type PhotoEvidenceAnalysis,
  type TriageAnalysis,
  type VoiceLanguage,
} from '@/lib/types'
import {
  ApiActionError,
  isLocationErrorCode,
  mapServerLocationCodeToState,
  requestFreshBrowserLocation,
  verifyCampusLocationOnServer,
  type CampusLocationSample,
  type LocationCheckState,
} from '@/lib/campus-location'

type ReportStep = 1 | 2 | 3 | 4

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

const VOICE_SAMPLES: Record<VoiceLanguage, { title: string; details: string }> = {
  'en-IN': {
    title: 'Library Wi-Fi not working',
    details: 'The Wi-Fi in the library is not working. It shows "Connected, no internet" on my laptop.',
  },
  'hi-IN': {
    title: 'हॉस्टल बी में पानी की टंकी से पानी लीक हो रहा है',
    details: 'बाथरूम के बाहर कॉरिडोर में पानी भर गया है और फिसलन हो रही है।',
  },
}

export function StudentReportFlow({
  initialEmergency = false,
  existingComplaints = [],
  onCancel,
  onSubmitComplaint,
  onViewComplaint,
}: {
  initialEmergency?: boolean
  existingComplaints?: Complaint[]
  onCancel: () => void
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
  }) => Promise<string | null>
  onViewComplaint: (complaintId: string) => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const evidenceAbortRef = useRef<AbortController | null>(null)
  const latestEvidenceSigRef = useRef('')
  const prevImageRef = useRef<string | undefined>(undefined)

  const [step, setStep] = useState<ReportStep>(1)

  // Step 1: Campus Location Verification + Issue Location
  const [locState, setLocState] = useState<LocationCheckState>('idle')
  const [locMessage, setLocMessage] = useState<string | null>(null)
  const [locationVerified, setLocationVerified] = useState(false)
  const [building, setBuilding] = useState<string>(campusBuildings[3] ?? campusBuildings[0]) // Central Library default if present
  const [roomDetail, setRoomDetail] = useState('')
  const [isEmergency, setIsEmergency] = useState(initialEmergency)

  // Step 2: Issue Details + Voice + Photo Evidence
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [voiceLang, setVoiceLang] = useState<VoiceLanguage>('en-IN')
  const [listening, setListening] = useState(false)
  const [voiceUsed, setVoiceUsed] = useState(false)
  const [voiceHint, setVoiceHint] = useState<string | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false)

  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>()
  const [imageName, setImageName] = useState<string | undefined>()
  const [imageSizeBytes, setImageSizeBytes] = useState<number | undefined>()
  const [evidenceState, setEvidenceState] = useState<
    | { status: 'idle' }
    | { status: 'checking'; signature: string }
    | { status: 'ready'; signature: string; review: PhotoEvidenceAnalysis; token: string }
    | { status: 'error'; signature: string; message: string }
  >({ status: 'idle' })

  // Step 3: Triage + Submission
  const [triageLoading, setTriageLoading] = useState(false)
  const [triageError, setTriageError] = useState<string | null>(null)
  const [analysis, setAnalysis] = useState<TriageAnalysis | null>(null)
  const [showAiDetails, setShowAiDetails] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  // Step 4: Success
  const [createdId, setCreatedId] = useState<string | null>(null)

  useEffect(() => {
    setIsEmergency(initialEmergency)
  }, [initialEmergency])

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop()
      evidenceAbortRef.current?.abort()
    }
  }, [])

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

        if (controller.signal.aborted || latestEvidenceSigRef.current !== targetSig) return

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
      } catch {
        if (controller.signal.aborted || latestEvidenceSigRef.current !== targetSig) return
        setEvidenceState({
          status: 'error',
          signature: targetSig,
          message: 'AI photo review is unavailable. Your photo will be sent to staff when you submit.',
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
    latestEvidenceSigRef.current = evidenceDraftSignature

    setEvidenceState((curr) =>
      curr.status !== 'idle' && curr.signature !== evidenceDraftSignature ? { status: 'idle' } : curr,
    )

    const timer = window.setTimeout(
      () => {
        void runEvidenceReview(evidenceDraftSignature, {
          imageDataUrl,
          title: title.trim(),
          description: description.trim(),
          location: combinedLocation,
          building,
        })
      },
      imageChanged ? 120 : 600,
    )

    return () => window.clearTimeout(timer)
  }, [imageDataUrl, hasMeaningfulReportText, title, description, combinedLocation, building, evidenceDraftSignature, runEvidenceReview])

  async function handleVerifyLocation() {
    if (locState === 'checking') return
    setLocState('checking')
    setLocMessage(null)

    try {
      const browserRes = await requestFreshBrowserLocation()
      if (!browserRes.ok) {
        setLocState(browserRes.state)
        setLocMessage(browserRes.error)
        setLocationVerified(false)
        return
      }

      const serverRes = await verifyCampusLocationOnServer(browserRes.sample)
      if (!serverRes.ok) {
        setLocState(serverRes.state)
        setLocMessage(serverRes.error)
        setLocationVerified(false)
        return
      }

      setLocState('on_campus')
      setLocMessage('Acropolis Institute campus')
      setLocationVerified(true)
    } catch {
      setLocState('service_error')
      setLocMessage('Unable to verify campus location right now. Please retry.')
      setLocationVerified(false)
    }
  }

  function processSelectedFile(file: File | undefined) {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFormError('Unsupported photo format. Please upload JPEG, PNG, or WebP.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setFormError('Image must be 2 MB or smaller.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result)
        setImageName(file.name)
        setImageSizeBytes(file.size)
        setFormError(null)
      }
    }
    reader.readAsDataURL(file)
  }

  function toggleVoiceMic() {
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
      const sample = VOICE_SAMPLES[voiceLang]
      if (!title.trim()) setTitle(sample.title)
      setDescription(sample.details)
      setVoiceUsed(true)
      setVoiceHint(`Browser speech unavailable — loaded sample ${voiceLang === 'hi-IN' ? 'Hindi' : 'English'} text.`)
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
          if (!title.trim()) setTitle(cleaned.slice(0, 90))
        }
      }
      rec.onerror = (ev) => {
        setListening(false)
        setVoiceHint(`Voice capture error (${ev.error}). You can edit text directly.`)
      }
      rec.onend = () => setListening(false)
      recognitionRef.current = rec
      rec.start()
      setListening(true)
      setVoiceHint(voiceLang === 'hi-IN' ? 'Listening in Hindi / Hinglish…' : 'Listening in English…')
    } catch {
      setListening(false)
      setVoiceHint('Could not access microphone. Please type your description.')
    }
  }

  async function handleProceedToReview(e: React.FormEvent) {
    e.preventDefault()
    if (title.trim().length < 3) {
      setFormError('Please enter an issue title (at least 3 characters).')
      return
    }
    setFormError(null)
    setStep(3)
    setTriageLoading(true)
    setTriageError(null)
    setSubmitError(null)
    try {
      const res = await fetch('/api/triage', {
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
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'AI routing analysis failed.')
      setAnalysis(data)
    } catch (err) {
      setTriageError(err instanceof Error ? err.message : 'Unable to analyze report.')
    } finally {
      setTriageLoading(false)
    }
  }

  async function handleConfirmAndSend() {
    if (!analysis || submitting) return
    setSubmitting(true)
    setSubmitError(null)
    setLocState('checking')
    try {
      const locResult = await requestFreshBrowserLocation()
      if (!locResult.ok) {
        setLocState(locResult.state)
        setSubmitError(locResult.error)
        return
      }
      setLocState('on_campus')

      const activeEvidenceToken =
        imageDataUrl && evidenceState.status === 'ready' && evidenceState.signature === evidenceDraftSignature
          ? evidenceState.token
          : undefined

      const newId = await onSubmitComplaint({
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

      if (!newId) {
        throw new Error('Complaint submission did not return a confirmed ticket ID.')
      }

      setCreatedId(newId)
      setStep(4)
    } catch (err) {
      if (err instanceof ApiActionError && isLocationErrorCode(err.code)) {
        setLocState(mapServerLocationCodeToState(err.code))
      }
      setSubmitError(err instanceof Error ? err.message : 'Could not submit complaint. Please retry.')
    } finally {
      setSubmitting(false)
    }
  }

  const savedTicket = createdId ? existingComplaints.find((c) => c.id === createdId) : undefined

  const renderEvidenceBadge = () => {
    if (!imageDataUrl) return <span className="text-xs text-[#A3ACA5]">None</span>
    if (evidenceState.status === 'checking' || evidenceState.status === 'idle') {
      return <span className="text-xs font-medium text-[#D5F64A]">Checking photo…</span>
    }
    if (evidenceState.status === 'ready' && evidenceState.signature === evidenceDraftSignature) {
      const rel = evidenceState.review.relevance
      const cls =
        rel === 'Supports the report'
          ? 'text-[#65D98B]'
          : rel === 'Doesn’t show the reported issue'
            ? 'text-[#F87171]'
            : 'text-[#F2BA49]'
      return <span className={cn('text-xs font-semibold', cls)}>{rel}</span>
    }
    return <span className="text-xs text-[#A3ACA5]">Awaiting staff review</span>
  }

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-200">
      {/* Top Bar: Back + Title + 3-Step Indicator */}
      {step < 4 && (
        <div className="flex flex-col gap-5 border-b border-[#303C32] pb-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (step === 1) onCancel()
                else if (step === 2) setStep(1)
                else setStep(2)
              }}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[#A3ACA5] transition-colors hover:text-[#F5F5ED]"
            >
              <ArrowLeft className="size-3.5" aria-hidden />
              Back
            </button>
            <h2 className="text-2xl font-bold tracking-tight text-[#F5F5ED] sm:text-3xl">
              {step === 3 ? 'Review your report' : 'Report an issue'}
            </h2>
            {isEmergency && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#F87171]/40 bg-[#F87171]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#F87171]">
                <ShieldAlert className="size-3" aria-hidden />
                Emergency
              </span>
            )}
          </div>

          {/* Horizontal 3-Step Indicator */}
          <ol className="flex items-center gap-3 sm:gap-5">
            {[
              { num: 1 as const, label: 'Location' },
              { num: 2 as const, label: 'Details' },
              { num: 3 as const, label: 'Review' },
            ].map((s, idx) => {
              const completed = step > s.num
              const current = step === s.num
              return (
                <li key={s.num} className="flex items-center gap-2.5 sm:gap-3">
                  <span
                    className={cn(
                      'flex size-7 items-center justify-center rounded-full border text-xs font-bold transition-colors duration-200',
                      completed
                        ? 'border-[#65D98B] bg-[#65D98B] text-[#111714]'
                        : current
                          ? 'border-[#D5F64A] bg-[#D5F64A] text-[#111714]'
                          : 'border-[#303C32] bg-[#19211C] text-[#A3ACA5]',
                    )}
                  >
                    {completed ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : s.num}
                  </span>
                  <span
                    className={cn(
                      'text-xs font-semibold sm:text-sm',
                      completed || current ? 'text-[#F5F5ED]' : 'text-[#A3ACA5]',
                    )}
                  >
                    {s.label}
                  </span>
                  {idx < 2 && <span aria-hidden className="h-[1px] w-6 bg-[#303C32] sm:w-14" />}
                </li>
              )
            })}
          </ol>
        </div>
      )}

      {/* STEP 1: LOCATION VERIFICATION */}
      {step === 1 && (
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
          {isEmergency && (
            <div className="flex items-start gap-3 rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-4 py-3 text-xs leading-relaxed text-[#F87171]">
              <PhoneCall className="mt-0.5 size-4 shrink-0" aria-hidden />
              <div>
                <p className="font-bold">Immediate danger? Contact Campus Security directly</p>
                <p className="mt-0.5 text-[#F5F5ED]/85">
                  Call Campus Security Control Desk (Col. Harish Rathore · cso@acropolis.in) or dial 112 immediately while submitting.
                </p>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-[#303C32] bg-[#19211C] p-5 sm:p-6">
            <div className="flex items-start gap-3.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#303C32] bg-[#111714] text-[#D5F64A]">
                <MapPin className="size-5" aria-hidden />
              </span>
              <div>
                <h3 className="text-lg font-bold text-[#F5F5ED]">Confirm you&apos;re on campus</h3>
                <p className="mt-0.5 text-xs text-[#A3ACA5]">
                  Verify your location to continue. Your GPS coordinates stay private in memory.
                </p>
              </div>
            </div>

            <div className="mt-5">
              {locationVerified && locState === 'on_campus' ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#65D98B]/40 bg-[#65D98B]/10 px-4 py-3">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#65D98B]">
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden />
                    Location verified · Acropolis Institute campus
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleVerifyLocation()}
                    className="text-xs font-medium text-[#A3ACA5] underline hover:text-[#F5F5ED]"
                  >
                    Re-check
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <button
                    type="button"
                    disabled={locState === 'checking'}
                    onClick={() => void handleVerifyLocation()}
                    className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-xl bg-[#D5F64A] px-5 text-sm font-semibold text-[#111714] transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    {locState === 'checking' ? (
                      <>
                        <Loader2 className="size-4 animate-spin" aria-hidden />
                        Checking location…
                      </>
                    ) : (
                      <>
                        <MapPin className="size-4" aria-hidden />
                        {locMessage ? 'Retry location check' : 'Use my location'}
                      </>
                    )}
                  </button>

                  {locMessage && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3.5 py-2.5 text-xs text-[#F87171]"
                    >
                      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                      <span>{locMessage}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Reported Issue Location Fields (Separate from Device GPS) */}
            <div className="mt-6 grid gap-4 border-t border-[#303C32] pt-5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="step1-building" className="text-xs font-semibold text-[#F5F5ED]">
                  Campus building <span className="text-[#D5F64A]">*</span>
                </label>
                <select
                  id="step1-building"
                  value={building}
                  onChange={(e) => setBuilding(e.target.value)}
                  className="h-11 rounded-xl border border-[#303C32] bg-[#101713] px-3 text-sm text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
                >
                  {campusBuildings.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="step1-room" className="text-xs font-semibold text-[#F5F5ED]">
                  Room or landmark (optional)
                </label>
                <input
                  id="step1-room"
                  value={roomDetail}
                  onChange={(e) => setRoomDetail(e.target.value)}
                  placeholder="e.g. L-101 or Floor 2"
                  className="h-11 rounded-xl border border-[#303C32] bg-[#101713] px-3.5 text-sm text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
                />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#303C32] pt-5">
              <button
                type="button"
                onClick={onCancel}
                className="h-10 rounded-xl border border-[#303C32] bg-[#111714] px-4 text-xs font-semibold text-[#A3ACA5] hover:text-[#F5F5ED]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!locationVerified}
                onClick={() => setStep(2)}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#D5F64A] px-5 text-sm font-semibold text-[#111714] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ArrowRight className="size-4" aria-hidden />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: COMPLAINT DETAILS & PHOTO EVIDENCE */}
      {step === 2 && (
        <form onSubmit={handleProceedToReview} className="grid items-start gap-6 lg:grid-cols-[1.85fr_1fr]">
          {/* Left Form Column (~65%) */}
          <div className="flex flex-col gap-5 rounded-2xl border border-[#303C32] bg-[#19211C] p-5 sm:p-6">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="step2-title" className="text-xs font-semibold text-[#F5F5ED]">
                Issue title <span className="text-[#D5F64A]">*</span>
              </label>
              <input
                id="step2-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Library Wi-Fi not working"
                className="h-11 rounded-xl border border-[#303C32] bg-[#101713] px-3.5 text-sm text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="step2-desc" className="text-xs font-semibold text-[#F5F5ED]">
                  Description
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setVoiceLang((l) => (l === 'en-IN' ? 'hi-IN' : 'en-IN'))}
                    className="rounded-lg border border-[#303C32] bg-[#111714] px-2 py-0.5 text-[11px] font-medium text-[#A3ACA5] hover:text-[#F5F5ED]"
                  >
                    {voiceLang === 'hi-IN' ? 'हिन्दी / Hinglish' : 'English'}
                  </button>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <textarea
                  id="step2-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what happened."
                  className="flex-1 rounded-xl border border-[#303C32] bg-[#101713] p-3.5 text-sm text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
                />
                <button
                  type="button"
                  onClick={toggleVoiceMic}
                  aria-label={listening ? 'Stop voice dictation' : 'Dictate description by voice'}
                  className={cn(
                    'flex size-11 shrink-0 items-center justify-center rounded-xl border transition-colors',
                    listening
                      ? 'border-[#D5F64A] bg-[#D5F64A] text-[#111714]'
                      : 'border-[#303C32] bg-[#111714] text-[#D5F64A] hover:border-[#D5F64A]',
                  )}
                >
                  {listening ? <MicOff className="size-4" aria-hidden /> : <Mic className="size-4" aria-hidden />}
                </button>
              </div>
              {voiceHint && <p className="text-[11px] text-[#A3ACA5]">{voiceHint}</p>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="step2-building" className="text-xs font-semibold text-[#F5F5ED]">
                  Building <span className="text-[#D5F64A]">*</span>
                </label>
                <select
                  id="step2-building"
                  value={building}
                  onChange={(e) => setBuilding(e.target.value)}
                  className="h-11 rounded-xl border border-[#303C32] bg-[#101713] px-3 text-sm text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
                >
                  {campusBuildings.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="step2-room" className="text-xs font-semibold text-[#F5F5ED]">
                  Room (optional)
                </label>
                <input
                  id="step2-room"
                  value={roomDetail}
                  onChange={(e) => setRoomDetail(e.target.value)}
                  placeholder="e.g. L-201"
                  className="h-11 rounded-xl border border-[#303C32] bg-[#101713] px-3.5 text-sm text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#303C32] bg-[#111714] px-4 py-3">
              <span className="flex items-center gap-2 text-xs font-medium text-[#F5F5ED]">
                <ShieldAlert className="size-4 text-[#F2BA49]" aria-hidden />
                Mark as emergency safety hazard
              </span>
              <input
                type="checkbox"
                checked={isEmergency}
                onChange={(e) => setIsEmergency(e.target.checked)}
                className="size-4 accent-[#D5F64A]"
              />
            </label>

            {/* Photo Evidence Upload & Live Gemini Review */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F5F5ED]">
                  Add photo evidence (optional)
                </span>
                <span className="text-[11px] text-[#A3ACA5]">JPEG, PNG, WebP · max 2 MB</span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  processSelectedFile(e.target.files?.[0])
                  e.target.value = ''
                }}
                className="hidden"
              />

              {!imageDataUrl ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault()
                    setDragActive(true)
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setDragActive(false)
                    processSelectedFile(e.dataTransfer.files?.[0])
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      fileInputRef.current?.click()
                    }
                  }}
                  className={cn(
                    'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition-colors',
                    dragActive
                      ? 'border-[#D5F64A] bg-[#D5F64A]/10'
                      : 'border-[#303C32] bg-[#101713] hover:border-[#D5F64A]/60',
                  )}
                >
                  <Upload className="size-5 text-[#D5F64A]" aria-hidden />
                  <p className="text-xs font-medium text-[#F5F5ED]">
                    Upload photo or drag and drop
                  </p>
                  <p className="text-[11px] text-[#A3ACA5]">
                    Avoid faces, IDs, or personal details
                  </p>
                </div>
              ) : (
                <SharedEvidenceReview
                  imageDataUrl={imageDataUrl}
                  imageName={imageName}
                  imageSizeBytes={imageSizeBytes}
                  evidenceState={
                    evidenceState.status === 'ready' && evidenceState.signature !== evidenceDraftSignature
                      ? { status: 'idle' }
                      : evidenceState
                  }
                  variant="split"
                  requireTextHint={
                    !hasMeaningfulReportText ? 'Add an issue title or description to check this photo.' : undefined
                  }
                  onReplace={() => fileInputRef.current?.click()}
                  onRemove={() => {
                    evidenceAbortRef.current?.abort()
                    setImageDataUrl(undefined)
                    setImageName(undefined)
                    setImageSizeBytes(undefined)
                    setEvidenceState({ status: 'idle' })
                  }}
                  onRetry={() =>
                    void runEvidenceReview(evidenceDraftSignature, {
                      imageDataUrl,
                      title: title.trim(),
                      description: description.trim(),
                      location: combinedLocation,
                      building,
                    })
                  }
                />
              )}
            </div>

            {formError && (
              <p role="alert" className="rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3.5 py-2 text-xs text-[#F87171]">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-between gap-3 border-t border-[#303C32] pt-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#303C32] bg-[#111714] px-4 text-xs font-semibold text-[#F5F5ED]"
              >
                <ArrowLeft className="size-3.5" aria-hidden />
                Back
              </button>
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#D5F64A] px-5 text-sm font-semibold text-[#111714] transition-opacity hover:opacity-90"
              >
                Review report
                <ArrowRight className="size-4" aria-hidden />
              </button>
            </div>
          </div>

          {/* Right Live Report Summary (~35% on desktop, expandable on mobile) */}
          <aside className="rounded-2xl border border-[#303C32] bg-[#19211C] p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#F5F5ED]">Report summary</h3>
              <button
                type="button"
                onClick={() => setMobileSummaryOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#D5F64A] lg:hidden"
              >
                {mobileSummaryOpen ? 'Hide' : 'Show'}
                {mobileSummaryOpen ? <ChevronUp className="size-3.5" aria-hidden /> : <ChevronDown className="size-3.5" aria-hidden />}
              </button>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="hidden items-center gap-1 text-xs font-medium text-[#D5F64A] hover:underline lg:inline-flex"
              >
                <PencilLine className="size-3" aria-hidden />
                Edit location
              </button>
            </div>

            <dl className={cn('mt-4 space-y-3 text-xs', !mobileSummaryOpen && 'hidden lg:block')}>
              <div className="border-b border-[#303C32]/70 pb-2.5">
                <dt className="text-[#A3ACA5]">Issue</dt>
                <dd className="mt-0.5 font-semibold text-[#F5F5ED]">
                  {title.trim() || 'Not entered yet'}
                </dd>
              </div>
              <div className="border-b border-[#303C32]/70 pb-2.5">
                <dt className="text-[#A3ACA5]">Description</dt>
                <dd className="mt-0.5 line-clamp-3 text-[#F5F5ED]">
                  {description.trim() || 'Optional details'}
                </dd>
              </div>
              <div className="border-b border-[#303C32]/70 pb-2.5">
                <dt className="text-[#A3ACA5]">Building &amp; room</dt>
                <dd className="mt-0.5 font-semibold text-[#F5F5ED]">{combinedLocation}</dd>
              </div>
              <div className="border-b border-[#303C32]/70 pb-2.5">
                <dt className="text-[#A3ACA5]">Campus verification</dt>
                <dd className="mt-0.5 font-semibold text-[#65D98B]">✓ Verified on campus</dd>
              </div>
              <div>
                <dt className="text-[#A3ACA5]">Evidence (AI review)</dt>
                <dd className="mt-0.5">{renderEvidenceBadge()}</dd>
              </div>
            </dl>
          </aside>
        </form>
      )}

      {/* STEP 3: REVIEW & CONFIRMATION */}
      {step === 3 && (
        <div className="flex flex-col gap-6">
          {triageLoading ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#303C32] bg-[#19211C] py-16 text-center">
              <Loader2 className="size-7 animate-spin text-[#D5F64A]" aria-hidden />
              <p className="text-sm font-semibold text-[#F5F5ED]">Analyzing classification &amp; department routing…</p>
              <p className="text-xs text-[#A3ACA5]">Calculating SLA and priority from campus rules</p>
            </div>
          ) : triageError || !analysis ? (
            <div className="rounded-2xl border border-[#F87171]/35 bg-[#19211C] p-6">
              <p className="text-sm font-semibold text-[#F87171]">{triageError ?? 'Unable to generate routing summary.'}</p>
              <div className="mt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="h-10 rounded-xl border border-[#303C32] bg-[#111714] px-4 text-xs font-semibold text-[#F5F5ED]"
                >
                  Back to details
                </button>
              </div>
            </div>
          ) : (
            <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
              {/* Left Key-Value Review */}
              <div className="rounded-2xl border border-[#303C32] bg-[#19211C] p-5 sm:p-6">
                <h3 className="text-base font-bold text-[#F5F5ED]">Review your report</h3>
                <p className="mt-0.5 text-xs text-[#A3ACA5]">
                  Confirm the details below before sending to ResolveX. Final staff assignment is confirmed on submission.
                </p>

                <dl className="mt-5 divide-y divide-[#303C32]/70 text-sm">
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="flex items-center gap-2 text-xs text-[#A3ACA5]">
                      <FileText className="size-3.5" aria-hidden />
                      Issue
                    </dt>
                    <dd className="text-right font-semibold text-[#F5F5ED]">{title.trim()}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="flex items-center gap-2 text-xs text-[#A3ACA5]">
                      <MapPin className="size-3.5" aria-hidden />
                      Location
                    </dt>
                    <dd className="text-right font-semibold text-[#F5F5ED]">{combinedLocation}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="flex items-center gap-2 text-xs text-[#A3ACA5]">
                      <Sparkles className="size-3.5" aria-hidden />
                      Classification
                    </dt>
                    <dd className="text-right font-semibold text-[#F5F5ED]">{analysis.category}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-xs text-[#A3ACA5]">Recommended team</dt>
                    <dd className="text-right font-semibold text-[#D5F64A]">
                      {analysis.department}
                      {analysis.owner ? ` · ${analysis.owner}` : ''}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-xs text-[#A3ACA5]">Priority</dt>
                    <dd className="text-right font-semibold capitalize text-[#F2BA49]">{analysis.priority}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="flex items-center gap-2 text-xs text-[#A3ACA5]">
                      <Clock className="size-3.5" aria-hidden />
                      Estimated resolution
                    </dt>
                    <dd className="text-right font-semibold text-[#F5F5ED]">{analysis.estimatedResolutionText}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-xs text-[#A3ACA5]">Escalation policy</dt>
                    <dd className="text-right text-xs text-[#A3ACA5]">
                      24h Dept Head · 48h Admin · 72h Principal
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="flex items-center gap-2 text-xs text-[#A3ACA5]">
                      <Camera className="size-3.5" aria-hidden />
                      Evidence review (AI)
                    </dt>
                    <dd className="text-right">{renderEvidenceBadge()}</dd>
                  </div>
                </dl>

                {/* Expandable AI Analysis */}
                <div className="mt-4 border-t border-[#303C32] pt-3">
                  <button
                    type="button"
                    onClick={() => setShowAiDetails((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D5F64A] hover:underline"
                  >
                    {showAiDetails ? 'Hide AI analysis' : 'View AI analysis'}
                    {showAiDetails ? <ChevronUp className="size-3.5" aria-hidden /> : <ChevronDown className="size-3.5" aria-hidden />}
                  </button>
                  {showAiDetails && (
                    <div className="mt-3 space-y-2 rounded-xl border border-[#303C32] bg-[#111714] p-3.5 text-xs text-[#A3ACA5]">
                      <p className="leading-relaxed text-[#F5F5ED]">{analysis.summary}</p>
                      <p>
                        Confidence: {Math.round(analysis.confidence * 100)}%
                        {typeof analysis.similarReportsCount === 'number'
                          ? ` · Similar cases: ${analysis.similarReportsCount}`
                          : ''}
                      </p>
                      {analysis.recommendedAction && <p>Action: {analysis.recommendedAction}</p>}
                    </div>
                  )}
                </div>

                {submitError && (
                  <p role="alert" className="mt-4 rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3.5 py-2.5 text-xs text-[#F87171]">
                    {submitError}
                  </p>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#303C32] pt-5">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setStep(2)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#303C32] bg-[#111714] px-4 text-xs font-semibold text-[#F5F5ED] disabled:opacity-50"
                    >
                      <ArrowLeft className="size-3.5" aria-hidden />
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setStep(2)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#303C32] bg-[#111714] px-4 text-xs font-semibold text-[#D5F64A] disabled:opacity-50"
                    >
                      <PencilLine className="size-3.5" aria-hidden />
                      Edit details
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleConfirmAndSend()}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#D5F64A] px-6 text-sm font-bold text-[#111714] transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="size-4 animate-spin" aria-hidden />
                        {locState === 'checking' ? 'Verifying location…' : 'Sending…'}
                      </>
                    ) : (
                      <>
                        Confirm and send
                        <Check className="size-4" strokeWidth={2.5} aria-hidden />
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Right Ticket Preview */}
              <aside className="rounded-2xl border border-[#303C32] bg-[#19211C] p-5">
                <p className="text-xs font-bold tracking-wider text-[#A3ACA5] uppercase">Ticket preview</p>
                <div className="mt-3 rounded-xl border border-[#303C32] bg-[#111714] p-4">
                  <span className="font-mono text-xs text-[#D5F64A]">Pending Ticket ID</span>
                  <h4 className="mt-1 text-base font-bold text-[#F5F5ED]">{title.trim()}</h4>
                  <p className="mt-1 text-xs text-[#A3ACA5]">{combinedLocation}</p>
                  <div className="mt-4 space-y-1.5 border-t border-[#303C32] pt-3 text-xs">
                    <p className="text-[#A3ACA5]">
                      Department: <strong className="text-[#F5F5ED]">{analysis.department}</strong>
                    </p>
                    <p className="text-[#A3ACA5]">
                      Priority: <strong className="capitalize text-[#F2BA49]">{analysis.priority}</strong>
                    </p>
                    <p className="text-[#A3ACA5]">
                      ETA: <strong className="text-[#F5F5ED]">{analysis.estimatedResolutionText}</strong>
                    </p>
                  </div>
                </div>
              </aside>
            </div>
          )}
        </div>
      )}

      {/* STEP 4: SUCCESSFUL SUBMISSION */}
      {step === 4 && createdId && (
        <div className="mx-auto flex w-full max-w-lg flex-col items-center rounded-2xl border border-[#303C32] bg-[#19211C] p-8 text-center animate-in fade-in zoom-in-95 duration-200">
          <div className="flex size-16 items-center justify-center rounded-full bg-[#65D98B]/15 text-[#65D98B]">
            <CheckCircle2 className="size-8" aria-hidden />
          </div>
          <h2 className="mt-5 text-2xl font-bold tracking-tight text-[#F5F5ED]">Issue submitted.</h2>
          <p className="mt-1 font-mono text-sm font-semibold text-[#D5F64A]">Ticket #{createdId}</p>

          <dl className="mt-6 w-full space-y-2 rounded-xl border border-[#303C32] bg-[#111714] p-4 text-left text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-[#A3ACA5]">Assigned department</dt>
              <dd className="font-semibold text-[#F5F5ED]">{savedTicket?.department ?? analysis?.department ?? 'Assigned'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#A3ACA5]">Assigned staff</dt>
              <dd className="font-semibold text-[#F5F5ED]">{savedTicket?.owner ?? analysis?.owner ?? 'Department Staff'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#A3ACA5]">Status</dt>
              <dd className="inline-flex items-center gap-1 font-semibold capitalize text-[#65D98B]">
                <ShieldCheck className="size-3.5" aria-hidden />
                {savedTicket?.status.replace('_', ' ') ?? 'Assigned'}
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => onViewComplaint(createdId)}
              className="h-11 flex-1 rounded-xl bg-[#D5F64A] px-5 text-sm font-semibold text-[#111714] hover:opacity-90"
            >
              View complaint
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="h-11 flex-1 rounded-xl border border-[#303C32] bg-[#111714] px-5 text-sm font-semibold text-[#F5F5ED] hover:border-[#D5F64A]/60"
            >
              Back to dashboard
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
