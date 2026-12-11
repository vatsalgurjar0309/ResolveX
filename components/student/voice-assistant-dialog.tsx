'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Keyboard,
  Loader2,
  Mic,
  PencilLine,
  PhoneOff,
  Radio,
  RotateCw,
  Send,
  ShieldAlert,
  Square,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { campusBuildings, type PhotoEvidenceAnalysis, type TriageAnalysis, type VoiceLanguage } from '@/lib/types'
import type {
  IntelligenceDebugTrace,
  IntelligenceTicketAnalysis,
  VoiceCollectedFields,
  VoiceIntakeApiResponse,
  VoiceTurn,
} from '@/lib/intelligence/engine'
import { EmergencySecurityNotice, LocationPermissionHelp } from '@/components/student/verify-campus-location'
import { SharedEvidenceReview, type SharedEvidenceState } from '@/components/student/shared-evidence-review'
import { SharedComplaintConfirmation, SharedComplaintSuccess } from '@/components/student/shared-complaint-confirmation'
import {
  ApiActionError,
  isLocationErrorCode,
  mapServerLocationCodeToState,
  requestFreshBrowserLocation,
  type CampusLocationSample,
  type LocationCheckState,
} from '@/lib/campus-location'

interface VoicePhotoEvidenceReview {
  relevance: string
  imageIntegrity: string
  visibleObservations: string
  reason: string
  suggestedNextStep: string
}

type VoicePhase =
  | 'ready'
  | 'listening'
  | 'processing'
  | 'transcribing'
  | 'thinking'
  | 'responding'
  | 'analyzing'
  | 'photo_prompt'
  | 'generating'
  | 'review'
  | 'editing'
  | 'submitted'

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
  maxAlternatives?: number
  onaudiostart: (() => void) | null
  onspeechstart: (() => void) | null
  onresult: ((e: SpeechRecognitionEventLike) => void) | null
  onerror: ((e: { error: string; message?: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort?: () => void
}

const DEMO_PROMPTS = [
  {
    id: 'sparks',
    label: 'Block C Switchboard Sparks',
    prompt: 'There are sparks coming from the switchboard near Hostel Block C Room 214 and smoke is visible.',
  },
  {
    id: 'wifi-hi',
    label: 'Hinglish: Block B WiFi',
    prompt: 'Hostel block B ke second floor par WiFi kaam nahi kar raha hai aur 50 students affect ho rahe hain.',
  },
  {
    id: 'id-card',
    label: 'Lost Student ID Card',
    prompt: 'I lost my student ID card.',
  },
  {
    id: 'water-leak',
    label: 'Boys Hostel Water Leak',
    prompt: 'There is water leakage near the boys hostel.',
  },
  {
    id: 'projector',
    label: 'Lecture Hall 4 Projector',
    prompt: 'The projector in lecture hall 4 is not working.',
  },
  {
    id: 'water-smell',
    label: 'Water Tank Foul Smell',
    prompt: 'There is a foul smell coming from the water tank.',
  },
] as const

const ANALYSIS_STAGES = [
  'Classifying complaint category & department',
  'Calculating emergency risk score & safety impact',
  'Estimating SLA timeline & escalation recommendation',
  'Checking similar campus complaints in Supabase',
]

function debugVoice(event: string, data?: unknown) {
  if (typeof console !== 'undefined') {
    if (data !== undefined) console.info(`[ResolvexVoice] ${event}`, data)
    else console.info(`[ResolvexVoice] ${event}`)
  }
}

function formatDuration(sec: number) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0')
  const s = String(sec % 60).padStart(2, '0')
  return `${m}:${s}`
}

export function VoiceAssistantDialog({
  open,
  onClose,
  onSubmitComplaint,
  onCompletedTicket,
}: {
  open: boolean
  onClose: () => void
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
  onCompletedTicket?: (complaintId: string) => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const recorderChunksRef = useRef<Blob[]>([])
  const recorderStreamRef = useRef<MediaStream | null>(null)
  const recordingStartMsRef = useRef<number>(0)
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const meterStreamRef = useRef<MediaStream | null>(null)
  const meterRafRef = useRef<number | null>(null)
  const evidenceAbortRef = useRef<AbortController | null>(null)
  const latestEvidenceSigRef = useRef<string>('')
  const imageInputRef = useRef<HTMLInputElement>(null)
  const voiceSessionIdRef = useRef<string>(`vs-${Date.now()}`)

  const latestTranscriptRef = useRef('')
  const desiredListeningRef = useRef(false)
  const isSubmittingRef = useRef(false)
  const networkRetryCountRef = useRef(0)
  const speechCloudBlockedRef = useRef(false)
  const startListeningFnRef = useRef<((autoTriggered?: boolean) => Promise<void>) | null>(null)

  const [voiceStarted, setVoiceStarted] = useState(false)
  const [phase, setPhase] = useState<VoicePhase>('ready')
  const [callSeconds, setCallSeconds] = useState(0)
  const [voiceLang, setVoiceLang] = useState<VoiceLanguage>('en-IN')
  const [audioEnabled, setAudioEnabled] = useState(true)
  const [textInputMode, setTextInputMode] = useState(false)
  const [recordingClip, setRecordingClip] = useState(false)
  const [statusNotice, setStatusNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [typedReply, setTypedReply] = useState('')
  const [liveCaption, setLiveCaption] = useState('')
  const [operatorPrompt, setOperatorPrompt] = useState('What problem are you facing?')
  const [speaking, setSpeaking] = useState(false)

  // Dynamic Conversation Memory
  const [history, setHistory] = useState<VoiceTurn[]>([])
  const [collected, setCollected] = useState<Partial<VoiceCollectedFields>>({})
  const [emergencyDetected, setEmergencyDetected] = useState(false)
  const [emergencySignals, setEmergencySignals] = useState<string[]>([])
  const [analysisStepIdx, setAnalysisStepIdx] = useState(0)
  const [analysis, setAnalysis] = useState<IntelligenceTicketAnalysis | null>(null)
  const [createdTicketId, setCreatedTicketId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitLocationState, setSubmitLocationState] = useState<LocationCheckState>('idle')
  const [bars, setBars] = useState<number[]>(() => Array.from({ length: 24 }, () => 14))
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>()
  const [imageName, setImageName] = useState<string | undefined>()
  const [imageSizeBytes, setImageSizeBytes] = useState<number | undefined>()
  const [photoChecking, setPhotoChecking] = useState(false)
  const [photoReview, setPhotoReview] = useState<VoicePhotoEvidenceReview | null>(null)
  const [photoReviewToken, setPhotoReviewToken] = useState<string | null>(null)
  const [photoReviewError, setPhotoReviewError] = useState<string | null>(null)
  const [photoReviewBypassed, setPhotoReviewBypassed] = useState(false)

  // Editable review state
  const [editTitle, setEditTitle] = useState('')
  const [editBuilding, setEditBuilding] = useState<string>(campusBuildings[0])
  const [editSpot, setEditSpot] = useState('')
  const [editDetails, setEditDetails] = useState('')
  const [editEmergency, setEditEmergency] = useState(false)

  const persistVoiceSession = useCallback(
    async (
      confirmationStatus: 'pending_review' | 'confirmed' | 'cancelled',
      linkedComplaintId: string | null = null,
      overrideHistory?: VoiceTurn[],
      overrideCollected?: Partial<VoiceCollectedFields>,
      overrideAnalysis?: IntelligenceTicketAnalysis | null,
    ) => {
      try {
        const hist = overrideHistory ?? history
        const col = overrideCollected ?? collected
        const ana = overrideAnalysis ?? analysis
        const transcript = hist
          .filter((h) => h.speaker === 'student')
          .map((h) => h.text)
          .join(' | ')
        await fetch('/api/campus/voice-sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: voiceSessionIdRef.current,
            complaintId: linkedComplaintId,
            voiceTranscript: transcript || col.rawDetails || '',
            conversationHistory: hist,
            aiAnalysis: ana ? { ...ana } : {},
            generatedTicket: {
              title: col.title || col.issueSummary || editTitle,
              location: col.locationCombined || '',
              building: col.building || editBuilding,
              affectedArea: ana?.affectedArea || col.affectedArea || col.locationCombined || '',
              safetyRisk: Boolean(ana?.safetyRisk || emergencyDetected),
            },
            userConfirmationStatus: confirmationStatus,
            engine: 'resolvex-campus-intelligence-engine',
          }),
        })
      } catch (err) {
        debugVoice('voiceSessionPersist:error', err)
      }
    },
    [history, collected, analysis, editTitle, editBuilding, emergencyDetected],
  )

  const stopLiveAudioMeter = useCallback(() => {
    if (meterRafRef.current !== null) {
      cancelAnimationFrame(meterRafRef.current)
      meterRafRef.current = null
    }
    analyserRef.current = null
    if (audioContextRef.current) {
      try {
        void audioContextRef.current.close()
      } catch {
        // ignore close errors
      }
      audioContextRef.current = null
    }
    if (meterStreamRef.current) {
      meterStreamRef.current.getTracks().forEach((t) => t.stop())
      meterStreamRef.current = null
    }
  }, [])

  const startLiveAudioMeter = useCallback(
    async (existingStream?: MediaStream) => {
      if (typeof window === 'undefined') return
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx || (!existingStream && !navigator.mediaDevices?.getUserMedia)) return

      stopLiveAudioMeter()
      try {
        const stream =
          existingStream ??
          (await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          }))
        if (!existingStream) {
          meterStreamRef.current = stream
        }
        const ctx = new AudioCtx()
        audioContextRef.current = ctx
        const source = ctx.createMediaStreamSource(stream)
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 64
        analyser.smoothingTimeConstant = 0.65
        source.connect(analyser)
        analyserRef.current = analyser

        const bins = new Uint8Array(analyser.frequencyBinCount)
        let lastUpdate = 0
        const sample = (now: number) => {
          if (!analyserRef.current) return
          if (now - lastUpdate >= 65) {
            lastUpdate = now
            analyser.getByteFrequencyData(bins)
            setBars(
              Array.from({ length: 24 }, (_, idx) => {
                const val = bins[idx % bins.length] ?? 0
                return Math.max(12, Math.min(96, 12 + Math.round((val / 255) * 84)))
              }),
            )
          }
          meterRafRef.current = requestAnimationFrame(sample)
        }
        meterRafRef.current = requestAnimationFrame(sample)
      } catch {
        // Microphone meter optional if browser blocks extra stream
      }
    },
    [stopLiveAudioMeter],
  )

  const stopSpeechHardware = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current)
      silenceTimerRef.current = null
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current)
      retryTimerRef.current = null
    }
    stopLiveAudioMeter()
    const rec = recognitionRef.current
    recognitionRef.current = null
    if (rec) {
      try {
        rec.onresult = null
        rec.onerror = null
        rec.onend = null
        rec.stop()
      } catch {
        // ignore stop errors
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop()
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null
    if (recorderStreamRef.current) {
      recorderStreamRef.current.getTracks().forEach((t) => t.stop())
      recorderStreamRef.current = null
    }
    setRecordingClip(false)
  }, [stopLiveAudioMeter])

  const speakOperatorLine = useCallback(
    (line: string, langHint: string | undefined, shouldAutoListenAfter: boolean) => {
      if (typeof window === 'undefined' || !audioEnabled || !('speechSynthesis' in window)) {
        if (shouldAutoListenAfter && !speechCloudBlockedRef.current) {
          setTimeout(() => {
            if (open && !isSubmittingRef.current) {
              void startListeningFnRef.current?.(true)
            }
          }, 600)
        }
        return
      }
      try {
        window.speechSynthesis.cancel()
        const utter = new SpeechSynthesisUtterance(line)
        const hasDevanagari = /[\u0900-\u097F]/.test(line)
        utter.lang = hasDevanagari || langHint === 'hi-IN' ? 'hi-IN' : 'en-IN'
        utter.rate = 1.03
        utter.onstart = () => {
          debugVoice('tts:start', { line })
          setSpeaking(true)
        }
        utter.onend = () => {
          debugVoice('tts:end')
          setSpeaking(false)
          if (shouldAutoListenAfter && !speechCloudBlockedRef.current) {
            setTimeout(() => {
              void startListeningFnRef.current?.(true)
            }, 320)
          } else {
            setPhase((curr) => (curr === 'responding' ? 'ready' : curr))
          }
        }
        utter.onerror = () => {
          setSpeaking(false)
          setPhase((curr) => (curr === 'responding' ? 'ready' : curr))
        }
        window.speechSynthesis.speak(utter)
      } catch {
        setSpeaking(false)
        setPhase((curr) => (curr === 'responding' ? 'ready' : curr))
      }
    },
    [audioEnabled, open],
  )

  const resetSession = useCallback(() => {
    desiredListeningRef.current = false
    isSubmittingRef.current = false
    networkRetryCountRef.current = 0
    speechCloudBlockedRef.current = false
    voiceSessionIdRef.current = `vs-${Date.now()}-${Math.floor(Math.random() * 1000)}`
    evidenceAbortRef.current?.abort()
    evidenceAbortRef.current = null
    latestEvidenceSigRef.current = ''
    stopSpeechHardware()
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setVoiceStarted(false)
    setPhase('ready')
    setCallSeconds(0)
    setTextInputMode(false)
    setStatusNotice(null)
    setError(null)
    setLiveCaption('')
    setTypedReply('')
    setOperatorPrompt('What problem are you facing?')
    setSpeaking(false)
    setHistory([])
    setCollected({})
    setEmergencyDetected(false)
    setEmergencySignals([])
    setAnalysisStepIdx(0)
    setAnalysis(null)
    setCreatedTicketId(null)
    setSubmitting(false)
    setImageDataUrl(undefined)
    setImageName(undefined)
    setImageSizeBytes(undefined)
    setPhotoChecking(false)
    setPhotoReview(null)
    setPhotoReviewToken(null)
    setPhotoReviewError(null)
    setPhotoReviewBypassed(false)
    setEditTitle('')
    setEditBuilding(campusBuildings[0])
    setEditSpot('')
    setEditDetails('')
    setEditEmergency(false)
  }, [stopSpeechHardware])

  useEffect(() => {
    const dlg = dialogRef.current
    if (!dlg) return
    if (open && !dlg.open) {
      resetSession()
      dlg.showModal()
    } else if (!open && dlg.open) {
      desiredListeningRef.current = false
      stopSpeechHardware()
      dlg.close()
    }
  }, [open, resetSession, stopSpeechHardware])

  useEffect(() => {
    return () => {
      desiredListeningRef.current = false
      stopSpeechHardware()
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [stopSpeechHardware])

  useEffect(() => {
    if (!open || phase === 'submitted') return
    const timer = setInterval(() => setCallSeconds((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [open, phase])

  useEffect(() => {
    if (!open) return
    // When live mic meter is running, AnalyserNode drives bars directly.
    if ((phase === 'listening' || recordingClip) && analyserRef.current) {
      return
    }
    let tick = 0
    const activeWave = phase === 'responding' || speaking || phase === 'analyzing' || phase === 'generating'
    const id = setInterval(() => {
      tick += 0.32
      setBars(
        Array.from({ length: 24 }, (_, idx) => {
          if (!activeWave) return 14
          const amplitude = phase === 'responding' || speaking ? 26 : 18
          return 14 + Math.round(Math.abs(Math.sin(tick + idx * 0.5)) * amplitude)
        }),
      )
    }, 95)
    return () => clearInterval(id)
  }, [open, phase, speaking, recordingClip])

  const submitStudentUtterance = useCallback(
    async (rawText: string) => {
      const cleaned = rawText.trim()
      if (!cleaned || isSubmittingRef.current) {
        return
      }
      isSubmittingRef.current = true
      desiredListeningRef.current = false
      stopSpeechHardware()
      debugVoice('utterance:submit', { cleaned, collected })

      setError(null)
      setStatusNotice(null)
      setLiveCaption(cleaned)
      setPhase('processing')
      await new Promise((r) => setTimeout(r, 200))
      setPhase('transcribing')
      await new Promise((r) => setTimeout(r, 220))
      setPhase('thinking')

      try {
        const res = await fetch('/api/voice-intake', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            utterance: cleaned,
            history,
            collected,
            languageHint: voiceLang,
          }),
        })

        const data = (await res.json()) as VoiceIntakeApiResponse & { error?: string }
        if (!res.ok) {
          throw new Error(data.error ?? `Resolvex Intelligence API error (${res.status})`)
        }

        if (data.debugTrace) {
          console.info('[ResolvexVoice][IntelligenceEngine] transcript:', data.debugTrace.userTranscript)
          console.info('[ResolvexVoice][IntelligenceEngine] scenario:', data.debugTrace.matchedScenario)
          console.info('[ResolvexVoice][IntelligenceEngine] parsed ticket data:', data.debugTrace.parsedTicketData)
        }

        const nextHistory: VoiceTurn[] = [
          ...history,
          { speaker: 'student', text: cleaned },
          { speaker: 'operator', text: data.nextQuestion },
        ]
        setHistory(nextHistory)
        setCollected(data.collected)
        setEmergencyDetected(data.emergencyDetected)
        setEmergencySignals(data.emergencySignals ?? [])
        setOperatorPrompt(data.nextQuestion)

        // Keep the live editable Report Draft synchronized as details arrive
        setEditTitle(data.collected.title || data.collected.issueSummary || cleaned)
        if (data.collected.building) setEditBuilding(data.collected.building)
        setEditSpot(data.collected.exactSpot || '')
        setEditDetails(data.collected.rawDetails || cleaned)
        setEditEmergency(Boolean(data.emergencyDetected || data.analysis?.isEmergency))

        // Invalidate any prior photo evidence token when draft text/location changes
        evidenceAbortRef.current?.abort()
        latestEvidenceSigRef.current = ''
        setPhotoReview(null)
        setPhotoReviewToken(null)
        setPhotoReviewError(null)
        setPhotoReviewBypassed(false)

        if (data.status === 'ready_for_review' && data.analysis) {
          setPhase('analyzing')
          speakOperatorLine(data.nextQuestion, voiceLang, false)
          setAnalysisStepIdx(1)
          await new Promise((r) => setTimeout(r, 260))
          setAnalysisStepIdx(2)
          await new Promise((r) => setTimeout(r, 260))
          setAnalysisStepIdx(3)
          await new Promise((r) => setTimeout(r, 260))
          setPhase('generating')
          setAnalysisStepIdx(4)
          await new Promise((r) => setTimeout(r, 320))

          setAnalysis(data.analysis)
          setLiveCaption('')

          const isUrgent = Boolean(data.emergencyDetected || data.analysis.isEmergency)
          if (isUrgent) {
            // Never delay an emergency report with an optional photo prompt
            setPhase('review')
          } else {
            setPhase('photo_prompt')
            setOperatorPrompt('Would you like to add a photo?')
            speakOperatorLine('Would you like to add a photo?', voiceLang, false)
          }

          void persistVoiceSession('pending_review', null, nextHistory, data.collected, data.analysis)
        } else {
          setLiveCaption('')
          setPhase('responding')
          speakOperatorLine(data.nextQuestion, voiceLang, true)
        }
      } catch (err) {
        debugVoice('intake:error', err)
        setError(err instanceof Error ? err.message : 'Unable to reach Resolvex Campus Intelligence Engine.')
        setPhase('ready')
      } finally {
        isSubmittingRef.current = false
      }
    },
    [stopSpeechHardware, collected, history, voiceLang, speakOperatorLine, persistVoiceSession],
  )

  const verifyMicrophonePermission = useCallback(async (): Promise<{ ok: boolean; errorMsg?: string }> => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      debugVoice('mic:unsupported', 'navigator.mediaDevices.getUserMedia missing')
      return { ok: false, errorMsg: 'Microphone API is unavailable in this browser. Switched to Text Input Mode.' }
    }

    try {
      if (navigator.permissions?.query) {
        const status = await navigator.permissions.query({ name: 'microphone' as PermissionName })
        debugVoice('mic:permissionState', status.state)
        if (status.state === 'denied') {
          return {
            ok: false,
            errorMsg: 'Microphone access is blocked in Chrome site settings. Allow Microphone next to the address bar or use Text Input Mode below.',
          }
        }
      }
    } catch {
      // permissions API optional in some browsers
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      const track = stream.getAudioTracks()[0]
      debugVoice('mic:streamAcquired', { label: track?.label, readyState: track?.readyState })
      stream.getTracks().forEach((t) => t.stop())
      return { ok: true }
    } catch (err) {
      const name = err instanceof Error ? err.name : 'UnknownError'
      debugVoice('mic:getUserMediaFailed', { name, message: err instanceof Error ? err.message : err })
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        return {
          ok: false,
          errorMsg: 'Microphone permission was denied. Enable mic permission in browser settings or use Text Input Mode below.',
        }
      }
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        return {
          ok: false,
          errorMsg: 'No active microphone hardware detected. Switched to Text Input Mode.',
        }
      }
      return {
        ok: false,
        errorMsg: 'Could not initialize microphone hardware. Switched to Text Input Mode.',
      }
    }
  }, [])

  const launchRecognitionSession = useCallback(
    (SpeechRec: new () => SpeechRecognitionInstance, autoTriggered: boolean) => {
      if (!desiredListeningRef.current) return

      const rec = new SpeechRec()
      rec.lang = voiceLang
      rec.continuous = true
      rec.interimResults = true
      rec.maxAlternatives = 1

      rec.onaudiostart = () => {
        debugVoice('sr:audiostart', { lang: voiceLang })
        networkRetryCountRef.current = 0
        setPhase('listening')
        setStatusNotice(null)
        void startLiveAudioMeter()
      }

      rec.onspeechstart = () => {
        debugVoice('sr:speechstart')
        networkRetryCountRef.current = 0
      }

      rec.onresult = (event) => {
        let fullTranscript = ''
        for (let i = 0; i < event.results.length; i++) {
          fullTranscript += event.results[i][0].transcript + ' '
        }
        const cleaned = fullTranscript.trim()
        latestTranscriptRef.current = cleaned
        setLiveCaption(cleaned)
        debugVoice('sr:result', { length: cleaned.length })

        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)
        if (cleaned.length >= 2) {
          silenceTimerRef.current = setTimeout(() => {
            const finalText = latestTranscriptRef.current.trim()
            if (finalText && !isSubmittingRef.current) {
              debugVoice('sr:silenceAutoSubmit', finalText)
              void submitStudentUtterance(finalText)
            }
          }, 1550)
        }
      }

      rec.onerror = (ev) => {
        debugVoice('sr:onerror', { error: ev.error, retries: networkRetryCountRef.current, autoTriggered })

        if (ev.error === 'no-speech') {
          setStatusNotice('No speech detected yet — keep speaking or tap Retry.')
          return
        }

        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          desiredListeningRef.current = false
          stopSpeechHardware()
          setTextInputMode(true)
          setPhase('ready')
          setError('Microphone permission denied. Enable Microphone in browser settings or use Text Input Mode below.')
          return
        }

        if (ev.error === 'network') {
          if (networkRetryCountRef.current < 2) {
            networkRetryCountRef.current += 1
            const attempt = networkRetryCountRef.current
            const delayMs = attempt === 1 ? 350 : 850
            setStatusNotice(`Network hiccup — retrying voice capture (${attempt}/2)...`)
            recognitionRef.current = null
            retryTimerRef.current = setTimeout(() => {
              if (desiredListeningRef.current) {
                debugVoice('sr:retryNetwork', { attempt })
                launchRecognitionSession(SpeechRec, autoTriggered)
              }
            }, delayMs)
            return
          }

          debugVoice('sr:networkTextModeActivated', 'Switching to Text Input Mode after retries failed')
          desiredListeningRef.current = false
          speechCloudBlockedRef.current = true
          stopSpeechHardware()
          setTextInputMode(true)
          setPhase('ready')
          setError(null)
          setStatusNotice(
            'Browser speech service unavailable. Text Input Mode enabled — type naturally or tap Retry once ready.',
          )
          return
        }

        if (ev.error === 'aborted') {
          return
        }

        desiredListeningRef.current = false
        stopSpeechHardware()
        setTextInputMode(true)
        setPhase('ready')
        setStatusNotice(`Speech capture interrupted (${ev.error}). Switched to Text Input Mode — tap Retry or type below.`)
      }

      rec.onend = () => {
        debugVoice('sr:onend', {
          desired: desiredListeningRef.current,
          leftoverLen: latestTranscriptRef.current.trim().length,
          cloudBlocked: speechCloudBlockedRef.current,
        })
        if (isSubmittingRef.current) return

        const leftover = latestTranscriptRef.current.trim()
        if (leftover.length >= 2) {
          void submitStudentUtterance(leftover)
          return
        }

        if (desiredListeningRef.current && !speechCloudBlockedRef.current && !retryTimerRef.current) {
          retryTimerRef.current = setTimeout(() => {
            retryTimerRef.current = null
            if (desiredListeningRef.current && !speechCloudBlockedRef.current) {
              debugVoice('sr:autoRestart')
              launchRecognitionSession(SpeechRec, autoTriggered)
            }
          }, 220)
        } else if (!desiredListeningRef.current) {
          setPhase((curr) => (curr === 'listening' ? 'ready' : curr))
        }
      }

      recognitionRef.current = rec
      try {
        rec.start()
        setPhase('listening')
        debugVoice('sr:started', { lang: voiceLang })
      } catch (err) {
        debugVoice('sr:startThrow', err)
        desiredListeningRef.current = false
        stopSpeechHardware()
        setTextInputMode(true)
        setPhase('ready')
        if (!autoTriggered) {
          setStatusNotice('Speech capture unavailable — Text Input Mode active below.')
        }
      }
    },
    [voiceLang, submitStudentUtterance, stopSpeechHardware],
  )

  const handleToggleListening = useCallback(
    async (autoTriggered = false) => {
      if (phase === 'listening' && !autoTriggered) {
        const captured = latestTranscriptRef.current.trim()
        desiredListeningRef.current = false
        stopSpeechHardware()
        if (captured.length >= 2) {
          await submitStudentUtterance(captured)
        } else {
          setPhase('ready')
          setStatusNotice('Stopped listening. Tap Retry or Speak to continue.')
        }
        return
      }

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
        setSpeaking(false)
      }

      setError(null)
      latestTranscriptRef.current = ''
      setLiveCaption('')

      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionInstance
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance
      }
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition

      if (!SpeechRec || speechCloudBlockedRef.current) {
        debugVoice('mic:usingTextMode', { hasSpeechRec: Boolean(SpeechRec), blocked: speechCloudBlockedRef.current })
        setTextInputMode(true)
        setPhase('ready')
        if (!autoTriggered) {
          setStatusNotice(
            SpeechRec
              ? 'Text Input Mode is active. Type below or tap Retry to attempt browser speech again.'
              : 'Browser SpeechRecognition is unsupported here. Switched to Text Input Mode below.',
          )
        }
        return
      }

      const perm = await verifyMicrophonePermission()
      if (!perm.ok) {
        setTextInputMode(true)
        setPhase('ready')
        setError(perm.errorMsg ?? 'Microphone unavailable. Switched to Text Input Mode.')
        return
      }

      desiredListeningRef.current = true
      networkRetryCountRef.current = 0
      setStatusNotice(null)
      launchRecognitionSession(SpeechRec, autoTriggered)
    },
    [phase, stopSpeechHardware, submitStudentUtterance, verifyMicrophonePermission, launchRecognitionSession],
  )

  useEffect(() => {
    startListeningFnRef.current = handleToggleListening
  }, [handleToggleListening])

  function handleStopCallActivity() {
    debugVoice('user:stop')
    desiredListeningRef.current = false
    stopSpeechHardware()
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      setSpeaking(false)
    }
    setPhase('ready')
    setStatusNotice('Voice capture stopped cleanly.')
  }

  function handleRetryMic() {
    debugVoice('user:retry')
    speechCloudBlockedRef.current = false
    networkRetryCountRef.current = 0
    setError(null)
    setStatusNotice(null)
    void handleToggleListening(false)
  }

  const handleStartVoiceReport = useCallback(async () => {
    setVoiceStarted(true)
    setError(null)
    setStatusNotice(null)
    setOperatorPrompt('What problem are you facing?')

    const micCheck = await verifyMicrophonePermission()
    if (!micCheck.ok) {
      setTextInputMode(true)
      setStatusNotice(micCheck.errorMsg ?? 'Microphone unavailable — use Text Input Mode or Record Clip below.')
      speakOperatorLine('What problem are you facing?', voiceLang, false)
      return
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance
    }
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition
    if (!SpeechRec || speechCloudBlockedRef.current) {
      setTextInputMode(true)
      setStatusNotice('Live speech recognition is unsupported in this browser. Use Record Clip or type below.')
      speakOperatorLine('What problem are you facing?', voiceLang, false)
      return
    }

    speakOperatorLine('What problem are you facing?', voiceLang, true)
  }, [verifyMicrophonePermission, speakOperatorLine, voiceLang])

  const normalizeEvidenceDraft = useCallback(() => {
    const building = collected.building || editBuilding || campusBuildings[0]
    const location = collected.locationCombined || (editSpot.trim() ? `${building} · ${editSpot.trim()}` : building)
    const title = (collected.title || collected.issueSummary || editTitle || 'Campus issue reported by voice').trim()
    const description = (collected.rawDetails || editDetails || title).trim()
    return { title, description, location, building }
  }, [collected, editBuilding, editSpot, editTitle, editDetails])

  const invalidatePhotoReview = useCallback(() => {
    evidenceAbortRef.current?.abort()
    evidenceAbortRef.current = null
    latestEvidenceSigRef.current = ''
    setPhotoChecking(false)
    setPhotoReview(null)
    setPhotoReviewToken(null)
    setPhotoReviewError(null)
    setPhotoReviewBypassed(false)
  }, [])

  const runVoicePhotoAnalysis = useCallback(
    async (dataUrl: string) => {
      const draft = normalizeEvidenceDraft()
      const sig = `${dataUrl.slice(0, 64)}:${dataUrl.length}|${draft.title}|${draft.description}|${draft.location}|${draft.building}`
      latestEvidenceSigRef.current = sig
      evidenceAbortRef.current?.abort()
      const controller = new AbortController()
      evidenceAbortRef.current = controller

      setPhotoChecking(true)
      setPhotoReview(null)
      setPhotoReviewToken(null)
      setPhotoReviewError(null)
      setPhotoReviewBypassed(false)

      try {
        const res = await fetch('/api/campus/evidence/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            imageDataUrl: dataUrl,
            title: draft.title,
            description: draft.description,
            location: draft.location,
            building: draft.building,
          }),
        })
        const json = (await res.json()) as {
          ok?: boolean
          review?: VoicePhotoEvidenceReview
          reviewToken?: string
          error?: string
        }
        if (latestEvidenceSigRef.current !== sig) return
        if (!res.ok || !json.ok || !json.review || !json.reviewToken) {
          setPhotoReviewError(
            json.error ?? 'AI photo review is unavailable. Your photo will be sent to staff when you submit.',
          )
          return
        }
        setPhotoReview(json.review)
        setPhotoReviewToken(json.reviewToken)
      } catch (err) {
        if ((err as Error)?.name === 'AbortError' || latestEvidenceSigRef.current !== sig) return
        setPhotoReviewError('AI photo review is unavailable. Your photo will be sent to staff when you submit.')
      } finally {
        if (latestEvidenceSigRef.current === sig) {
          setPhotoChecking(false)
        }
      }
    },
    [normalizeEvidenceDraft],
  )

  async function handleToggleClipRecording() {
    if (recordingClip && mediaRecorderRef.current) {
      debugVoice('clip:stop')
      mediaRecorderRef.current.stop()
      setRecordingClip(false)
      stopLiveAudioMeter()
      return
    }

    setError(null)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setStatusNotice('Audio clip recording unsupported in this browser — type cleanly below.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      recorderStreamRef.current = stream
      recorderChunksRef.current = []
      recordingStartMsRef.current = Date.now()
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4'
      const recorder = new MediaRecorder(stream, { mimeType })

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recorderChunksRef.current.push(e.data)
      }

      recorder.onstop = async () => {
        const durationSeconds = Math.max(1, Math.min(45, Math.round((Date.now() - recordingStartMsRef.current) / 1000)))
        stopLiveAudioMeter()
        stream.getTracks().forEach((t) => t.stop())
        recorderStreamRef.current = null
        setRecordingClip(false)

        const blob = new Blob(recorderChunksRef.current, { type: mimeType })
        if (blob.size < 400) return

        setPhase('transcribing')
        debugVoice('clip:uploading', { size: blob.size, mimeType, durationSeconds })
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => {
              const out = typeof reader.result === 'string' ? reader.result.split(',')[1] ?? '' : ''
              resolve(out)
            }
            reader.onerror = () => reject(new Error('Failed to encode clip'))
            reader.readAsDataURL(blob)
          })

          const res = await fetch('/api/voice-transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64: base64, mimeType, durationSeconds, languageHint: voiceLang }),
          })
          const json = (await res.json()) as { ok: boolean; transcript?: string; error?: string }
          debugVoice('clip:transcribeResult', { ok: json.ok, hasTranscript: Boolean(json.transcript) })
          if (res.ok && json.ok && json.transcript) {
            await submitStudentUtterance(json.transcript)
          } else {
            setPhase('ready')
            setStatusNotice(json.error ?? 'Use live browser speech or Text Input Mode below.')
          }
        } catch {
          setPhase('ready')
          setStatusNotice('Could not transcribe audio clip — please type cleanly below.')
        }
      }

      mediaRecorderRef.current = recorder
      recorder.start()
      setRecordingClip(true)
      void startLiveAudioMeter(stream)
      setStatusNotice('Recording audio clip... Tap Stop Recording when finished.')
      debugVoice('clip:started')
    } catch (err) {
      debugVoice('clip:error', err)
      setStatusNotice('Could not start audio clip recorder — type cleanly below.')
    }
  }

  async function handleTypedSend(e: React.FormEvent) {
    e.preventDefault()
    if (!typedReply.trim()) return
    const text = typedReply
    setTypedReply('')
    await submitStudentUtterance(text)
  }

  async function handleReanalyzeEdits(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const combinedLocation = editSpot.trim() ? `${editBuilding} · ${editSpot.trim()}` : editBuilding
      const res = await fetch('/api/voice-intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'reanalyze',
          title: editTitle.trim(),
          location: combinedLocation,
          details: editDetails.trim(),
          isEmergency: editEmergency,
          languageHint: voiceLang,
        }),
      })
      const json = (await res.json()) as {
        ok?: boolean
        analysis?: IntelligenceTicketAnalysis
        debugTrace?: IntelligenceDebugTrace
        error?: string
      }
      if (!res.ok || !json.analysis) {
        throw new Error(json.error ?? `Resolvex classification update failed (${res.status}).`)
      }
      if (json.debugTrace) {
        console.info('[ResolvexVoice][IntelligenceEngine] transcript:', json.debugTrace.userTranscript)
        console.info('[ResolvexVoice][IntelligenceEngine] scenario:', json.debugTrace.matchedScenario)
        console.info('[ResolvexVoice][IntelligenceEngine] parsed ticket data:', json.debugTrace.parsedTicketData)
      }
      const nextAnalysis = json.analysis
      const updatedCollected: Partial<VoiceCollectedFields> = {
        ...collected,
        title: editTitle.trim(),
        issueSummary: editTitle.trim(),
        building: editBuilding,
        exactSpot: editSpot.trim(),
        locationCombined: combinedLocation,
        rawDetails: editDetails.trim(),
      }
      setAnalysis(nextAnalysis)
      setCollected(updatedCollected)
      setEmergencyDetected(Boolean(editEmergency || nextAnalysis.isEmergency))
      invalidatePhotoReview()
      setPhase('review')
      if (imageDataUrl) {
        void runVoicePhotoAnalysis(imageDataUrl)
      }
      void persistVoiceSession('pending_review', null, history, updatedCollected, nextAnalysis)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save edits via Resolvex Campus Intelligence Engine.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleDraftImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Only JPEG, PNG, or WebP images are supported.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Image must be under 2 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result
        setImageDataUrl(dataUrl)
        setImageName(file.name)
        setImageSizeBytes(file.size)
        setError(null)
        void runVoicePhotoAnalysis(dataUrl)
      }
    }
    reader.readAsDataURL(file)
  }

  async function handleFinalSubmit() {
    if (!analysis || submitting) return
    setSubmitting(true)
    setError(null)
    setSubmitLocationState('checking')
    setPhase('generating')
    setAnalysisStepIdx(4)
    try {
      const locResult = await requestFreshBrowserLocation()
      if (!locResult.ok) {
        setSubmitLocationState(locResult.state)
        setError(locResult.error)
        setPhase('review')
        return
      }

      setSubmitLocationState('on_campus')
      const { title, description, location, building } = normalizeEvidenceDraft()

      const id = await onSubmitComplaint({
        title,
        description,
        location,
        building,
        isEmergency: Boolean(emergencyDetected || analysis.isEmergency),
        voiceUsed: true,
        imageDataUrl,
        imageName,
        evidenceReviewToken: photoReviewToken ?? undefined,
        locationCheck: locResult.sample,
        analysis,
      })

      if (!id) {
        throw new Error('Complaint submission did not return a confirmed ticket ID.')
      }

      await persistVoiceSession('confirmed', id, history, collected, analysis)

      setCreatedTicketId(id)
      setPhase('submitted')
      speakOperatorLine(`Ticket confirmed and dispatched to ${analysis.displayDepartment ?? analysis.department}.`, voiceLang, false)
    } catch (err) {
      if (err instanceof ApiActionError && isLocationErrorCode(err.code)) {
        setSubmitLocationState(mapServerLocationCodeToState(err.code))
      } else {
        setSubmitLocationState('service_error')
      }
      setError(err instanceof Error ? err.message : 'Could not submit complaint.')
      setPhase('review')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCancelTicket() {
    await persistVoiceSession('cancelled', null)
    handleEndCall()
  }

  function handleEndCall() {
    resetSession()
    if (dialogRef.current?.open) {
      dialogRef.current.close()
    }
    onClose()
  }

  const stateBadgeLabel =
    recordingClip
      ? 'Recording'
      : phase === 'listening'
        ? 'Listening'
        : phase === 'processing' || phase === 'thinking'
          ? 'Processing'
          : phase === 'transcribing'
            ? 'Transcribing'
            : phase === 'responding'
              ? 'Speaking'
              : phase === 'photo_prompt'
                ? photoChecking
                  ? 'Checking Photo'
                  : 'Photo Evidence'
                : phase === 'analyzing'
                  ? 'Processing'
                  : phase === 'generating'
                    ? 'Submitting'
                    : phase === 'review' || phase === 'editing'
                      ? 'Review'
                      : phase === 'submitted'
                        ? 'Submitted'
                        : 'Ready'

  const isCallProcessing =
    phase === 'processing' || phase === 'transcribing' || phase === 'thinking' || phase === 'analyzing' || phase === 'generating'

  const memoryFacts = useMemo(() => {
    const facts: { label: string; value: string }[] = []
    if (collected.issueSummary) facts.push({ label: 'Issue', value: collected.issueSummary })
    if (collected.locationCombined) facts.push({ label: 'Location', value: collected.locationCombined })
    if (collected.displayDepartment) facts.push({ label: 'Department', value: collected.displayDepartment })
    if (collected.severityNote) facts.push({ label: 'Severity', value: collected.severityNote })
    if (collected.smokeVisible !== undefined && collected.smokeVisible !== null) {
      facts.push({ label: 'Smoke', value: collected.smokeVisible ? 'Visible' : 'None visible' })
    }
    if (collected.evacuationRequired !== undefined && collected.evacuationRequired !== null) {
      facts.push({ label: 'Evacuation', value: collected.evacuationRequired ? 'Required' : 'Not required' })
    }
    if (collected.startedWhen) facts.push({ label: 'Started', value: collected.startedWhen })
    if (collected.affectedArea) facts.push({ label: 'Affected', value: collected.affectedArea })
    return facts
  }, [collected])

  const sharedEvidenceState: SharedEvidenceState = photoChecking
    ? { status: 'checking' }
    : photoReview
      ? { status: 'ready', review: photoReview as PhotoEvidenceAnalysis, token: photoReviewToken ?? undefined }
      : photoReviewError
        ? { status: 'error', message: photoReviewError }
        : photoReviewBypassed
          ? { status: 'error', message: 'AI photo review skipped — attachment will be sent for staff review.' }
          : { status: 'idle' }

  const isListeningVisual = phase === 'listening' || recordingClip

  return (
    <dialog
      ref={dialogRef}
      aria-label="Talk to ResolveX"
      onCancel={(e) => {
        e.preventDefault()
        handleEndCall()
      }}
      className="m-auto max-h-[94dvh] w-[min(50rem,calc(100vw-1rem))] overflow-y-auto rounded-2xl border border-[#303C32] bg-[#111714] p-0 font-[family-name:var(--font-geist-sans)] text-[#F5F5ED] shadow-[0_28px_80px_-20px_rgba(0,0,0,0.85)] backdrop:bg-black/70"
    >
      {/* Compact Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#303C32] bg-[#0A100D] px-5 py-3.5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (phase === 'editing') setPhase('review')
              else if (phase === 'review' && !emergencyDetected) setPhase('photo_prompt')
              else handleEndCall()
            }}
            aria-label="Back"
            className="flex size-8 items-center justify-center rounded-lg border border-[#303C32] bg-[#19211C] text-[#A3ACA5] transition-colors hover:text-[#F5F5ED]"
          >
            <ArrowLeft className="size-4" aria-hidden />
          </button>
          <div>
            <h2 className="text-sm font-bold tracking-tight text-[#F5F5ED]">
              Talk to Resolve<span className="text-[#D5F64A]">X</span>
            </h2>
            <p className="font-mono text-[11px] text-[#A3ACA5] tabular-nums">
              {voiceLang === 'hi-IN' ? 'हिन्दी / Hinglish' : 'English'} · {formatDuration(callSeconds)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Segmented Language Selector */}
          <div className="flex rounded-xl border border-[#303C32] bg-[#19211C] p-0.5" role="group" aria-label="Voice language">
            {(
              [
                { id: 'en-IN', label: 'English' },
                { id: 'hi-IN', label: 'हिन्दी' },
              ] as const
            ).map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setVoiceLang(l.id)}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors',
                  voiceLang === l.id ? 'bg-[#D5F64A] text-[#111714]' : 'text-[#A3ACA5] hover:text-[#F5F5ED]',
                )}
              >
                {l.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !audioEnabled
              setAudioEnabled(next)
              if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel()
                setSpeaking(false)
              }
            }}
            aria-label={audioEnabled ? 'Mute voice output' : 'Unmute voice output'}
            className="flex size-9 items-center justify-center rounded-xl border border-[#303C32] bg-[#19211C] text-[#A3ACA5] transition-colors hover:text-[#F5F5ED]"
          >
            {audioEnabled ? <Volume2 className="size-4 text-[#D5F64A]" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
          </button>

          <button
            type="button"
            onClick={handleEndCall}
            aria-label="End call"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#F87171]/35 bg-[#F87171]/12 px-3 text-xs font-semibold text-[#F87171] transition-colors hover:bg-[#F87171]/25"
          >
            <PhoneOff className="size-3.5" aria-hidden />
            <span className="hidden sm:inline">End call</span>
          </button>
        </div>
      </header>

      <div className="p-5 sm:p-7">
        {emergencyDetected && phase !== 'submitted' && (
          <div className="mb-5 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-4 py-2.5 text-xs text-[#F87171]">
              <span className="flex items-center gap-2 font-semibold">
                <ShieldAlert className="size-4 shrink-0" aria-hidden />
                Emergency hazard detected · Immediate escalation
              </span>
              <span className="rounded-full bg-[#19211C] px-2.5 py-0.5 text-[11px] font-medium">
                {emergencySignals.join(', ') || 'Safety Critical'}
              </span>
            </div>
            <EmergencySecurityNotice />
          </div>
        )}

        {error && (
          <div className="mb-5 flex flex-col gap-2">
            <div role="alert" className="rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-4 py-3 text-xs text-[#F87171]">
              {error}
            </div>
            {submitLocationState === 'permission_blocked' && <LocationPermissionHelp />}
          </div>
        )}

        {statusNotice && !error && (
          <div className="mb-5 rounded-xl border border-[#303C32] bg-[#19211C] px-4 py-2.5 text-xs text-[#A3ACA5]">
            {statusNotice}
          </div>
        )}

        {/* VOICE WORKSPACE STAGE */}
        {(phase === 'ready' ||
          phase === 'listening' ||
          phase === 'processing' ||
          phase === 'transcribing' ||
          phase === 'thinking' ||
          phase === 'responding' ||
          phase === 'analyzing' ||
          phase === 'generating') && (
          <div className="flex flex-col items-center gap-5 text-center">
            {/* Real-Time Voice Activity State Pill */}
            <div className="inline-flex items-center gap-2 rounded-full border border-[#303C32] bg-[#19211C] px-3.5 py-1.5 text-xs font-semibold">
              {isCallProcessing ? (
                <Loader2 className="size-3.5 animate-spin text-[#D5F64A]" aria-hidden />
              ) : (
                <span
                  className={cn(
                    'size-2 rounded-full',
                    isListeningVisual
                      ? 'animate-pulse bg-[#65D98B]'
                      : phase === 'responding' || speaking
                        ? 'animate-pulse bg-[#D5F64A]'
                        : 'bg-[#A3ACA5]',
                  )}
                />
              )}
              <span className="text-[#F5F5ED]">
                {recordingClip
                  ? 'Recording...'
                  : phase === 'listening'
                    ? 'Listening...'
                    : phase === 'responding'
                      ? 'Speaking...'
                      : stateBadgeLabel}
              </span>
            </div>

            {/* Compact Horizontal Lime Waveform */}
            <div aria-hidden className="flex h-14 w-full max-w-sm items-center justify-center gap-1 px-4">
              {bars.map((heightPct, i) => (
                <span
                  key={i}
                  className={cn(
                    'w-1 rounded-full transition-all duration-100',
                    isListeningVisual || phase === 'responding' || speaking
                      ? 'bg-[#D5F64A]'
                      : 'bg-[#303C32]',
                  )}
                  style={{ height: `${Math.max(12, Math.min(92, heightPct))}%` }}
                />
              ))}
            </div>

            {phase === 'analyzing' || phase === 'generating' ? (
              <div className="w-full max-w-md rounded-2xl border border-[#303C32] bg-[#19211C] p-5 text-left">
                <p className="mb-3 text-[11px] font-bold tracking-wider text-[#D5F64A] uppercase">
                  {phase === 'generating' ? 'Submitting Ticket' : 'Analyzing Complaint'}
                </p>
                <ol className="flex flex-col gap-2.5">
                  {ANALYSIS_STAGES.map((stageLabel, idx) => {
                    const done = analysisStepIdx > idx + 1 || (phase === 'generating' && idx <= 2)
                    const active = analysisStepIdx === idx + 1
                    return (
                      <li key={stageLabel} className="flex items-center gap-2.5 text-xs">
                        <span
                          className={cn(
                            'flex size-5 shrink-0 items-center justify-center rounded-full',
                            done
                              ? 'bg-[#65D98B] text-[#111714]'
                              : active
                                ? 'bg-[#D5F64A] text-[#111714]'
                                : 'border border-[#303C32] bg-[#111714] text-[#A3ACA5]',
                          )}
                        >
                          {done ? (
                            <Check className="size-3" strokeWidth={2.75} aria-hidden />
                          ) : active ? (
                            <Loader2 className="size-3 animate-spin" aria-hidden />
                          ) : (
                            <span className="size-1 rounded-full bg-[#A3ACA5]" />
                          )}
                        </span>
                        <span className={cn('font-medium', done || active ? 'text-[#F5F5ED]' : 'text-[#A3ACA5]')}>
                          {stageLabel}
                        </span>
                      </li>
                    )
                  })}
                </ol>
              </div>
            ) : (
              <div className="w-full max-w-xl space-y-3">
                {/* Current Assistant Question */}
                <h3 className="text-xl font-bold tracking-tight text-[#F5F5ED] sm:text-2xl">
                  {operatorPrompt}
                </h3>

                {/* Live Transcript Panel (Provisional + Confirmed History) */}
                {(liveCaption || history.length > 0) && (
                  <div className="rounded-xl border border-[#303C32] bg-[#19211C] p-3.5 text-left">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold tracking-wider text-[#A3ACA5] uppercase">
                        Live transcript
                      </span>
                      {history.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setTextInputMode(true)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D5F64A] hover:underline"
                        >
                          <PencilLine className="size-3" aria-hidden />
                          Edit
                        </button>
                      )}
                    </div>

                    {liveCaption && (
                      <p className="mt-1.5 text-sm font-medium text-[#D5F64A]">
                        {liveCaption}
                        <span className="ml-2 text-[10px] font-normal text-[#A3ACA5]">(provisional)</span>
                      </p>
                    )}

                    {history.length > 0 && (
                      <div className="mt-2 max-h-24 space-y-1 overflow-y-auto border-t border-[#303C32]/70 pt-2 text-xs">
                        {history.slice(-4).map((turn, i) => (
                          <p key={i} className={turn.speaker === 'student' ? 'text-[#F5F5ED]' : 'text-[#A3ACA5]'}>
                            <strong className="font-semibold">
                              {turn.speaker === 'student' ? 'You: ' : 'ResolveX: '}
                            </strong>
                            {turn.text}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Explicit Start Voice Report Gate */}
            {!voiceStarted && phase === 'ready' && history.length === 0 && !isCallProcessing && (
              <div className="flex flex-col items-center gap-2.5 pt-1">
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleStartVoiceReport()}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-[#D5F64A] px-6 text-sm font-bold text-[#111714] transition-opacity hover:opacity-90"
                  >
                    <Mic className="size-4" aria-hidden />
                    Start voice report
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setVoiceStarted(true)
                      setTextInputMode(true)
                    }}
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-[#303C32] bg-[#19211C] px-5 text-xs font-semibold text-[#F5F5ED] hover:border-[#D5F64A]/60"
                  >
                    <Keyboard className="size-4" aria-hidden />
                    Type instead
                  </button>
                </div>
                <p className="text-xs text-[#A3ACA5]">
                  Tap Start voice report to enable your microphone.
                </p>
              </div>
            )}

            {/* Compact Control Bar */}
            {voiceStarted && !isCallProcessing && (
              <div className="flex w-full flex-col items-center gap-3">
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setTextInputMode((v) => !v)}
                    className={cn(
                      'inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors',
                      textInputMode
                        ? 'border-[#D5F64A] bg-[#D5F64A]/15 text-[#D5F64A]'
                        : 'border-[#303C32] bg-[#19211C] text-[#F5F5ED] hover:border-[#D5F64A]/50',
                    )}
                  >
                    <Keyboard className="size-3.5" aria-hidden />
                    Type instead
                  </button>

                  {(phase === 'listening' || phase === 'responding' || recordingClip) && (
                    <button
                      type="button"
                      onClick={handleStopCallActivity}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#303C32] bg-[#19211C] px-3 text-xs font-medium text-[#F5F5ED] hover:border-[#D5F64A]/50"
                    >
                      <Square className="size-3 fill-current" aria-hidden />
                      Pause
                    </button>
                  )}

                  {/* Primary Circular Electric-Lime Microphone Button */}
                  <button
                    type="button"
                    onClick={() => void handleToggleListening(false)}
                    aria-label={phase === 'listening' ? 'Submit spoken reply' : 'Tap to speak'}
                    className={cn(
                      'flex size-14 items-center justify-center rounded-full bg-[#D5F64A] text-[#111714] shadow-[0_10px_28px_-8px_rgba(213,246,74,0.5)] transition-all duration-150 hover:scale-[1.03] active:scale-[0.97]',
                      phase === 'listening' && 'ring-6 ring-[#D5F64A]/25',
                    )}
                  >
                    <Mic className="size-6" aria-hidden />
                  </button>

                  <button
                    type="button"
                    onClick={handleRetryMic}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#303C32] bg-[#19211C] px-3 text-xs font-medium text-[#F5F5ED] hover:border-[#D5F64A]/50"
                  >
                    <RotateCw className="size-3.5" aria-hidden />
                    Retry
                  </button>

                  {(textInputMode || speechCloudBlockedRef.current) && (
                    <button
                      type="button"
                      onClick={() => void handleToggleClipRecording()}
                      className={cn(
                        'inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors',
                        recordingClip
                          ? 'border-[#D5F64A] bg-[#D5F64A] text-[#111714]'
                          : 'border-[#303C32] bg-[#19211C] text-[#F5F5ED]',
                      )}
                    >
                      <Radio className="size-3.5" aria-hidden />
                      {recordingClip ? 'Stop clip' : 'Record clip'}
                    </button>
                  )}
                </div>

                {textInputMode && (
                  <form onSubmit={handleTypedSend} className="flex w-full max-w-md gap-2">
                    <input
                      value={typedReply}
                      onChange={(e) => setTypedReply(e.target.value)}
                      placeholder="Reply in English, Hindi, or Hinglish..."
                      autoFocus
                      className="h-10 flex-1 rounded-xl border border-[#303C32] bg-[#101713] px-3.5 text-xs text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
                    />
                    <button
                      type="submit"
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#D5F64A] px-4 text-xs font-bold text-[#111714] hover:opacity-90"
                    >
                      <Send className="size-3.5" aria-hidden />
                      Send
                    </button>
                  </form>
                )}

                {history.length === 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                    <span className="text-[11px] text-[#A3ACA5]">Demo inputs:</span>
                    {DEMO_PROMPTS.map((demo) => (
                      <button
                        key={demo.id}
                        type="button"
                        onClick={() => {
                          setVoiceStarted(true)
                          void submitStudentUtterance(demo.prompt)
                        }}
                        className="rounded-full border border-[#303C32] bg-[#19211C] px-2.5 py-1 text-[11px] text-[#A3ACA5] transition-colors hover:border-[#D5F64A]/60 hover:text-[#F5F5ED]"
                      >
                        {demo.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Compact Editable Report Summary */}
            {voiceStarted && (history.length > 0 || editTitle || editDetails) && (
              <div className="w-full rounded-2xl border border-[#303C32] bg-[#19211C] p-4 text-left">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#F5F5ED]">Report summary (editable)</p>
                  <div className="flex items-center gap-2">
                    {collected.displayDepartment && (
                      <span className="rounded-full border border-[#D5F64A]/35 bg-[#D5F64A]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#D5F64A]">
                        {collected.displayDepartment}
                      </span>
                    )}
                    <span className="rounded-full border border-[#65D98B]/35 bg-[#65D98B]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#65D98B]">
                      Campus verified
                    </span>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="live-draft-title" className="text-[11px] font-medium text-[#A3ACA5]">
                      Issue title
                    </label>
                    <input
                      id="live-draft-title"
                      value={editTitle}
                      onChange={(e) => {
                        const val = e.target.value
                        setEditTitle(val)
                        setCollected((prev) => ({ ...prev, title: val, issueSummary: val }))
                        invalidatePhotoReview()
                      }}
                      placeholder="Waiting for issue summary..."
                      className="mt-1 h-9 w-full rounded-lg border border-[#303C32] bg-[#101713] px-3 text-xs text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
                    />
                  </div>
                  <div>
                    <label htmlFor="live-draft-building" className="text-[11px] font-medium text-[#A3ACA5]">
                      Building
                    </label>
                    <select
                      id="live-draft-building"
                      value={editBuilding}
                      onChange={(e) => {
                        const val = e.target.value
                        setEditBuilding(val)
                        setCollected((prev) => ({
                          ...prev,
                          building: val,
                          locationCombined: editSpot.trim() ? `${val} · ${editSpot.trim()}` : val,
                        }))
                        invalidatePhotoReview()
                      }}
                      className="mt-1 h-9 w-full rounded-lg border border-[#303C32] bg-[#101713] px-2.5 text-xs text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
                    >
                      {campusBuildings.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="live-draft-spot" className="text-[11px] font-medium text-[#A3ACA5]">
                      Floor / room
                    </label>
                    <input
                      id="live-draft-spot"
                      value={editSpot}
                      onChange={(e) => {
                        const val = e.target.value
                        setEditSpot(val)
                        setCollected((prev) => ({
                          ...prev,
                          exactSpot: val,
                          locationCombined: val.trim() ? `${editBuilding} · ${val.trim()}` : editBuilding,
                        }))
                        invalidatePhotoReview()
                      }}
                      placeholder="e.g. Room 21"
                      className="mt-1 h-9 w-full rounded-lg border border-[#303C32] bg-[#101713] px-3 text-xs text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="live-draft-details" className="text-[11px] font-medium text-[#A3ACA5]">
                      Description
                    </label>
                    <textarea
                      id="live-draft-details"
                      rows={2}
                      value={editDetails}
                      onChange={(e) => {
                        const val = e.target.value
                        setEditDetails(val)
                        setCollected((prev) => ({ ...prev, rawDetails: val }))
                        invalidatePhotoReview()
                      }}
                      placeholder="Details captured from voice..."
                      className="mt-1 w-full rounded-lg border border-[#303C32] bg-[#101713] p-2.5 text-xs text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* OPTIONAL PHOTO EVIDENCE STEP */}
        {phase === 'photo_prompt' && analysis && (
          <div className="flex flex-col gap-5">
            <div className="text-center">
              <p className="text-[11px] font-bold tracking-wider text-[#D5F64A] uppercase">
                Optional photo evidence
              </p>
              <h3 className="mt-1 text-2xl font-bold text-[#F5F5ED]">Would you like to add a photo?</h3>
              <p className="mt-1 text-xs text-[#A3ACA5]">
                Avoid including faces, IDs, or personal details.
              </p>
            </div>

            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleDraftImageUpload}
              className="hidden"
            />

            {!imageDataUrl ? (
              <div className="flex flex-wrap items-center justify-center gap-3 py-4">
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#D5F64A] px-5 text-xs font-bold text-[#111714] hover:opacity-90"
                >
                  <Upload className="size-4" aria-hidden />
                  Upload photo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPhase('review')
                    speakOperatorLine(
                      `Ready to review your ${analysis.category} report for ${collected.locationCombined || editBuilding}.`,
                      voiceLang,
                      false,
                    )
                  }}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#303C32] bg-[#19211C] px-5 text-xs font-semibold text-[#F5F5ED]"
                >
                  Skip
                </button>
              </div>
            ) : (
              <SharedEvidenceReview
                variant="split"
                imageDataUrl={imageDataUrl}
                imageName={imageName}
                imageSizeBytes={imageSizeBytes}
                evidenceState={sharedEvidenceState}
                onReplace={() => imageInputRef.current?.click()}
                onRemove={() => {
                  invalidatePhotoReview()
                  setImageDataUrl(undefined)
                  setImageName(undefined)
                  setImageSizeBytes(undefined)
                  if (imageInputRef.current) imageInputRef.current.value = ''
                }}
                onRetry={() => void runVoicePhotoAnalysis(imageDataUrl)}
                continueLabel={photoChecking || photoReviewError ? 'Continue for staff review' : 'Continue'}
                onContinue={() => {
                  if (photoChecking) {
                    evidenceAbortRef.current?.abort()
                    setPhotoChecking(false)
                    setPhotoReviewBypassed(true)
                  }
                  setPhase('review')
                  speakOperatorLine(
                    `Ready to review your ${analysis.category} report for ${collected.locationCombined || editBuilding}.`,
                    voiceLang,
                    false,
                  )
                }}
              />
            )}
          </div>
        )}

        {/* SHARED FINAL CONFIRMATION */}
        {phase === 'review' && analysis && (
          <div className="flex flex-col gap-5">
            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleDraftImageUpload}
              className="hidden"
            />

            {imageDataUrl && imageName ? (
              <SharedEvidenceReview
                variant="split"
                imageDataUrl={imageDataUrl}
                imageName={imageName}
                imageSizeBytes={imageSizeBytes}
                evidenceState={sharedEvidenceState}
                onReplace={() => imageInputRef.current?.click()}
                onRemove={() => {
                  invalidatePhotoReview()
                  setImageDataUrl(undefined)
                  setImageName(undefined)
                  setImageSizeBytes(undefined)
                  if (imageInputRef.current) imageInputRef.current.value = ''
                }}
                onRetry={() => void runVoicePhotoAnalysis(imageDataUrl)}
              />
            ) : (
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#303C32] bg-[#19211C] px-4 py-3 text-xs font-medium text-[#A3ACA5] transition-colors hover:border-[#D5F64A]/60 hover:text-[#F5F5ED]"
              >
                <Camera className="size-4 text-[#D5F64A]" aria-hidden />
                <span>Attach optional photo (AI evidence review)</span>
              </button>
            )}

            <SharedComplaintConfirmation
              title={collected.title || collected.issueSummary || editTitle}
              description={collected.rawDetails || editDetails}
              locationVerified
              buildingAndRoom={collected.locationCombined || editBuilding}
              department={analysis.displayDepartment ?? analysis.department}
              assigneeLabel={analysis.owner}
              priority={analysis.priority}
              eta={analysis.estimatedResolutionText}
              evidenceStatusLabel={
                imageDataUrl
                  ? photoReview
                    ? `${photoReview.relevance} · ${photoReview.imageIntegrity}`
                    : 'Awaiting staff review'
                  : undefined
              }
              evidenceReady={Boolean(photoReview && photoReview.relevance === 'Supports the report')}
              aiSummary={analysis.executiveSummary ?? analysis.summary}
              confidence={analysis.confidence}
              similarReportsCount={analysis.similarReportsCount}
              submitting={submitting}
              submitButtonLabel={
                submitting
                  ? submitLocationState === 'checking'
                    ? 'Verifying location…'
                    : 'Sending…'
                  : error
                    ? 'Retry location & send'
                    : 'Confirm and send'
              }
              error={error}
              onBack={() => void handleCancelTicket()}
              onEdit={() => {
                setError(null)
                setSubmitLocationState('idle')
                setPhase('editing')
              }}
              onConfirm={handleFinalSubmit}
            />
          </div>
        )}

        {/* INLINE EDIT PANEL */}
        {phase === 'editing' && (
          <form onSubmit={handleReanalyzeEdits} className="flex flex-col gap-4">
            <div>
              <p className="text-[11px] font-bold tracking-wider text-[#D5F64A] uppercase">Edit details</p>
              <h3 className="mt-1 text-xl font-bold text-[#F5F5ED]">Refine ticket information</h3>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="voice-edit-title" className="text-xs font-semibold text-[#F5F5ED]">
                Title
              </label>
              <input
                id="voice-edit-title"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="h-10 rounded-xl border border-[#303C32] bg-[#101713] px-3.5 text-sm text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="voice-edit-building" className="text-xs font-semibold text-[#F5F5ED]">
                  Building
                </label>
                <select
                  id="voice-edit-building"
                  value={editBuilding}
                  onChange={(e) => setEditBuilding(e.target.value)}
                  className="h-10 rounded-xl border border-[#303C32] bg-[#101713] px-3 text-sm text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
                >
                  {campusBuildings.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="voice-edit-spot" className="text-xs font-semibold text-[#F5F5ED]">
                  Floor / room
                </label>
                <input
                  id="voice-edit-spot"
                  value={editSpot}
                  onChange={(e) => setEditSpot(e.target.value)}
                  placeholder="Room 214 / Second floor"
                  className="h-10 rounded-xl border border-[#303C32] bg-[#101713] px-3.5 text-sm text-[#F5F5ED] placeholder:text-[#A3ACA5] outline-none focus:border-[#D5F64A]"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="voice-edit-details" className="text-xs font-semibold text-[#F5F5ED]">
                Description
              </label>
              <textarea
                id="voice-edit-details"
                rows={3}
                value={editDetails}
                onChange={(e) => setEditDetails(e.target.value)}
                className="rounded-xl border border-[#303C32] bg-[#101713] p-3 text-sm text-[#F5F5ED] outline-none focus:border-[#D5F64A]"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs font-semibold text-[#F87171]">
              <input
                type="checkbox"
                checked={editEmergency}
                onChange={(e) => setEditEmergency(e.target.checked)}
                className="size-4 accent-[#F87171]"
              />
              Mark as Critical Emergency Hazard
            </label>

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPhase('review')}
                className="h-10 rounded-xl border border-[#303C32] bg-[#19211C] px-4 text-xs font-semibold text-[#F5F5ED]"
              >
                Back to review
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#D5F64A] px-5 text-xs font-bold text-[#111714] hover:opacity-90"
              >
                {submitting && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                Update ticket
              </button>
            </div>
          </form>
        )}

        {/* SHARED SUCCESS SCREEN */}
        {phase === 'submitted' && analysis && createdTicketId && (
          <SharedComplaintSuccess
            ticketId={createdTicketId}
            department={analysis.displayDepartment ?? analysis.department}
            assigneeLabel={analysis.owner}
            onTrack={() => {
              const id = createdTicketId
              handleEndCall()
              if (id && onCompletedTicket) onCompletedTicket(id)
            }}
          />
        )}
      </div>
    </dialog>
  )
}
