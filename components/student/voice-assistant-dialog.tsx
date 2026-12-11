'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Keyboard,
  Loader2,
  MapPin,
  Mic,
  PencilLine,
  PhoneOff,
  Radio,
  RotateCw,
  Send,
  ShieldAlert,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { campusBuildings, type TriageAnalysis, type VoiceLanguage } from '@/lib/types'
import type {
  IntelligenceDebugTrace,
  IntelligenceTicketAnalysis,
  VoiceCollectedFields,
  VoiceIntakeApiResponse,
  VoiceTurn,
} from '@/lib/intelligence/engine'
import { PriorityLabel } from '@/components/cas-ui'
import { ImageAssessmentPanel } from '@/components/student/image-assessment-panel'
import { buildImageAssessmentReport } from '@/lib/intelligence/image-assessment'

type VoicePhase =
  | 'ready'
  | 'listening'
  | 'processing'
  | 'transcribing'
  | 'thinking'
  | 'responding'
  | 'analyzing'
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
  const imageInputRef = useRef<HTMLInputElement>(null)
  const voiceSessionIdRef = useRef<string>(`vs-${Date.now()}`)

  const latestTranscriptRef = useRef('')
  const desiredListeningRef = useRef(false)
  const isSubmittingRef = useRef(false)
  const networkRetryCountRef = useRef(0)
  const speechCloudBlockedRef = useRef(false)
  const startListeningFnRef = useRef<((autoTriggered?: boolean) => Promise<void>) | null>(null)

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
  const [operatorPrompt, setOperatorPrompt] = useState(
    'Hello, I am the ResolveX Campus Intelligence Engine. Tap the microphone when ready and describe your issue.',
  )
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
  const [bars, setBars] = useState<number[]>(() => Array.from({ length: 24 }, () => 16))
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>()
  const [imageName, setImageName] = useState<string | undefined>()
  const [imageSizeBytes, setImageSizeBytes] = useState<number | undefined>()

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

  const stopSpeechHardware = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current)
      silenceTimerRef.current = null
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current)
      retryTimerRef.current = null
    }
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
  }, [])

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
    stopSpeechHardware()
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setPhase('ready')
    setCallSeconds(0)
    setTextInputMode(false)
    setStatusNotice(null)
    setError(null)
    setLiveCaption('')
    setTypedReply('')
    setOperatorPrompt(
      'Hello, I am the ResolveX Campus Intelligence Engine. Tap the microphone when ready and describe your issue.',
    )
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
    let tick = 0
    const activeWave =
      phase === 'listening' ||
      phase === 'processing' ||
      phase === 'transcribing' ||
      phase === 'thinking' ||
      phase === 'responding' ||
      phase === 'analyzing' ||
      phase === 'generating' ||
      recordingClip ||
      speaking
    const id = setInterval(() => {
      tick += 0.36
      const hasSpeechWords = liveCaption.trim().length > 0
      setBars(
        Array.from({ length: 24 }, (_, idx) => {
          if (!activeWave) return 14 + Math.round(Math.sin(tick * 0.5 + idx * 0.4) * 5)
          const amplitude =
            phase === 'listening' || recordingClip ? (hasSpeechWords ? 46 : 26) : phase === 'responding' || speaking ? 34 : 28
          return 16 + Math.round(Math.abs(Math.sin(tick + idx * 0.52)) * amplitude)
        }),
      )
    }, 85)
    return () => clearInterval(id)
  }, [open, phase, speaking, recordingClip, liveCaption])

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

        if (data.status === 'ready_for_review' && data.analysis) {
          setPhase('analyzing')
          speakOperatorLine(data.nextQuestion, voiceLang, false)
          setAnalysisStepIdx(1)
          await new Promise((r) => setTimeout(r, 300))
          setAnalysisStepIdx(2)
          await new Promise((r) => setTimeout(r, 300))
          setAnalysisStepIdx(3)
          await new Promise((r) => setTimeout(r, 300))
          setPhase('generating')
          setAnalysisStepIdx(4)
          await new Promise((r) => setTimeout(r, 380))

          setAnalysis(data.analysis)
          setEditTitle(data.collected.title || data.collected.issueSummary || cleaned)
          setEditBuilding(data.collected.building || campusBuildings[0])
          setEditSpot(data.collected.exactSpot || '')
          setEditDetails(data.collected.rawDetails || cleaned)
          setEditEmergency(Boolean(data.emergencyDetected || data.analysis.isEmergency))
          setLiveCaption('')
          setPhase('review')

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

  async function handleToggleClipRecording() {
    if (recordingClip && mediaRecorderRef.current) {
      debugVoice('clip:stop')
      mediaRecorderRef.current.stop()
      setRecordingClip(false)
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
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4'
      const recorder = new MediaRecorder(stream, { mimeType })

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recorderChunksRef.current.push(e.data)
      }

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        recorderStreamRef.current = null
        setRecordingClip(false)

        const blob = new Blob(recorderChunksRef.current, { type: mimeType })
        if (blob.size < 400) return

        setPhase('transcribing')
        debugVoice('clip:uploading', { size: blob.size, mimeType })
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
            body: JSON.stringify({ audioBase64: base64, mimeType }),
          })
          const json = (await res.json()) as { ok: boolean; transcript?: string; error?: string }
          debugVoice('clip:transcribeResult', json)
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
      setStatusNotice('Recording voice clip... Tap Stop Clip when finished.')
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
      setPhase('review')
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
    if (file.size > 2 * 1024 * 1024) {
      setError('Image must be under 2 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result)
        setImageName(file.name)
        setImageSizeBytes(file.size)
        setError(null)
      }
    }
    reader.readAsDataURL(file)
  }

  async function handleFinalSubmit() {
    if (!analysis) return
    setSubmitting(true)
    setPhase('generating')
    setAnalysisStepIdx(4)
    try {
      const building = collected.building || editBuilding || campusBuildings[0]
      const location = collected.locationCombined || (editSpot ? `${building} · ${editSpot}` : building)
      const title = collected.title || collected.issueSummary || editTitle || 'Campus issue reported by voice'
      const description = collected.rawDetails || editDetails || title

      const id = await onSubmitComplaint({
        title,
        description,
        location,
        building,
        isEmergency: Boolean(emergencyDetected || analysis.isEmergency),
        voiceUsed: true,
        imageDataUrl,
        imageName,
        analysis,
      })

      await persistVoiceSession('confirmed', id, history, collected, analysis)

      setCreatedTicketId(id ?? 'Logged')
      setPhase('submitted')
      speakOperatorLine(`Ticket confirmed and dispatched to ${analysis.displayDepartment ?? analysis.department}.`, voiceLang, false)
    } catch (err) {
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
    onClose()
  }

  const stateBadgeLabel =
    phase === 'listening'
      ? 'Listening...'
      : phase === 'processing'
        ? 'Processing...'
        : phase === 'transcribing'
          ? 'Transcribing...'
          : phase === 'thinking'
            ? 'Thinking...'
            : phase === 'responding'
              ? 'AI Response...'
              : phase === 'analyzing'
                ? 'Analyzing...'
                : phase === 'generating'
                  ? 'Generating Ticket'
                  : phase === 'review' || phase === 'editing'
                    ? 'Ready for Review'
                    : phase === 'submitted'
                      ? 'Ticket Dispatched'
                      : 'Operator Connected'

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

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault()
        handleEndCall()
      }}
      className="m-auto max-h-[94dvh] w-[min(46rem,calc(100vw-1.25rem))] overflow-y-auto rounded-[2rem] bg-background p-0 text-foreground shadow-[0_32px_90px_-20px_rgba(19,38,56,0.45)] backdrop:bg-[#132638]/55"
    >
      {/* Top Operator Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface/55 px-6 py-4 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="relative flex size-2.5">
            {phase !== 'submitted' && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-copper/60" />
            )}
            <span
              className={cn(
                'relative inline-flex size-2.5 rounded-full',
                emergencyDetected ? 'bg-danger' : 'bg-copper',
              )}
            />
          </span>
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-copper uppercase">
              ResolveX Campus Intelligence Engine
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {textInputMode ? 'Text Input Mode' : 'Voice Call Active'} · {formatDuration(callSeconds)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl bg-card p-1 shadow-sm" role="group" aria-label="Voice language">
            {(
              [
                { id: 'en-IN', label: 'EN / Hinglish' },
                { id: 'hi-IN', label: 'हिन्दी' },
              ] as const
            ).map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setVoiceLang(l.id)}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors',
                  voiceLang === l.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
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
            aria-label={audioEnabled ? 'Mute voice operator audio' : 'Unmute voice operator audio'}
            className="flex size-9 items-center justify-center rounded-xl bg-card text-muted-foreground shadow-sm transition-colors hover:text-foreground"
          >
            {audioEnabled ? <Volume2 className="size-4 text-copper" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
          </button>

          <button
            type="button"
            onClick={handleEndCall}
            aria-label="End voice call"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-danger-soft px-3 text-xs font-semibold text-danger transition-colors hover:bg-danger hover:text-white"
          >
            <PhoneOff className="size-3.5" aria-hidden />
            <span className="hidden sm:inline">End Call</span>
          </button>
        </div>
      </div>

      <div className="p-6 sm:p-10">
        {emergencyDetected && phase !== 'submitted' && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-danger-soft/85 px-5 py-3 text-xs text-danger">
            <span className="flex items-center gap-2 font-semibold">
              <ShieldAlert className="size-4 shrink-0" aria-hidden />
              Critical Hazard Detected · Immediate Emergency Escalation
            </span>
            <span className="rounded-full bg-white/80 px-2.5 py-0.5 font-medium">
              {emergencySignals.join(', ') || 'Safety Critical'}
            </span>
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-2xl bg-danger-soft/75 px-5 py-3.5 text-xs leading-relaxed text-danger">
            {error}
          </div>
        )}

        {statusNotice && !error && (
          <div className="mb-5 rounded-2xl bg-accent-soft/60 px-5 py-3 text-xs leading-relaxed text-foreground">
            {statusNotice}
          </div>
        )}

        {/* VOICE-FIRST CALL STAGE */}
        {(phase === 'ready' ||
          phase === 'listening' ||
          phase === 'processing' ||
          phase === 'transcribing' ||
          phase === 'thinking' ||
          phase === 'responding' ||
          phase === 'analyzing' ||
          phase === 'generating') && (
          <div className="flex flex-col items-center text-center">
            <div
              className={cn(
                'inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide transition-all duration-300',
                phase === 'listening' || recordingClip
                  ? 'bg-accent-soft text-copper'
                  : phase === 'analyzing' || phase === 'generating'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-surface text-navy',
              )}
            >
              {isCallProcessing && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
              {(phase === 'listening' || recordingClip) && (
                <span className="size-2 animate-pulse rounded-full bg-copper" />
              )}
              {phase === 'responding' && <Radio className="size-3.5 animate-pulse text-copper" aria-hidden />}
              <span>{recordingClip ? 'Recording Clip...' : stateBadgeLabel}</span>
            </div>

            {/* Harmonic Acoustic Visualizer */}
            <div className="relative my-7 flex h-32 w-full max-w-sm items-center justify-center">
              <div
                aria-hidden
                className={cn(
                  'absolute size-28 rounded-full transition-all duration-700',
                  phase === 'listening' || recordingClip
                    ? 'scale-110 bg-copper/12'
                    : isCallProcessing
                      ? 'scale-105 bg-primary/8'
                      : 'scale-95 bg-surface',
                )}
              />
              <div aria-hidden className="relative flex h-20 items-center justify-center gap-1 rounded-3xl px-4">
                {bars.map((heightPct, i) => (
                  <span
                    key={i}
                    className={cn(
                      'w-1 rounded-full transition-all duration-100',
                      phase === 'listening' || recordingClip
                        ? 'bg-copper'
                        : phase === 'analyzing' || phase === 'generating'
                          ? 'bg-navy'
                          : phase === 'responding' || speaking
                            ? 'bg-copper/85'
                            : 'bg-primary/35',
                    )}
                    style={{ height: `${heightPct}%` }}
                  />
                ))}
              </div>
            </div>

            {phase === 'analyzing' || phase === 'generating' ? (
              <div className="w-full max-w-md rounded-3xl bg-surface/55 p-6 text-left">
                <p className="mb-4 text-[11px] font-semibold tracking-[0.16em] text-copper uppercase">
                  {phase === 'generating' ? 'Generating Ticket' : 'Analyzing...'}
                </p>
                <ol className="flex flex-col gap-3">
                  {ANALYSIS_STAGES.map((stageLabel, idx) => {
                    const done = analysisStepIdx > idx + 1 || (phase === 'generating' && idx <= 2)
                    const active = analysisStepIdx === idx + 1
                    return (
                      <li key={stageLabel} className="flex items-center gap-3 text-xs">
                        <span
                          className={cn(
                            'flex size-5 shrink-0 items-center justify-center rounded-full transition-colors',
                            done ? 'bg-success text-white' : active ? 'bg-copper text-white' : 'bg-card text-muted-foreground',
                          )}
                        >
                          {done ? (
                            <Check className="size-3" strokeWidth={2.75} aria-hidden />
                          ) : active ? (
                            <Loader2 className="size-3 animate-spin" aria-hidden />
                          ) : (
                            <span className="size-1.5 rounded-full bg-muted-foreground/40" />
                          )}
                        </span>
                        <span className={cn('font-medium', !done && !active && 'text-muted-foreground')}>
                          {stageLabel}
                        </span>
                      </li>
                    )
                  })}
                </ol>
              </div>
            ) : (
              <div className="flex max-w-lg flex-col items-center gap-3">
                <h2 className="font-serif text-2xl font-semibold leading-snug tracking-tight text-pretty text-foreground sm:text-[1.65rem]">
                  &ldquo;{operatorPrompt}&rdquo;
                </h2>

                {liveCaption && (
                  <p className="mt-1 rounded-2xl bg-surface/75 px-5 py-2.5 text-sm leading-relaxed text-foreground">
                    <span className="mr-2 text-[11px] font-semibold tracking-wider text-copper uppercase">
                      Live Transcript:
                    </span>
                    {liveCaption}
                  </p>
                )}
              </div>
            )}

            {/* Dynamic Conversation Memory Pills */}
            {memoryFacts.length > 0 && (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                {memoryFacts.map((f) => (
                  <span
                    key={f.label}
                    className="inline-flex items-center gap-1.5 rounded-full bg-surface/70 px-3 py-1 text-[11px]"
                  >
                    <span className="font-semibold text-copper">{f.label}:</span>
                    <span className="max-w-[13rem] truncate font-medium text-foreground">{f.value}</span>
                  </span>
                ))}
              </div>
            )}

            {/* Controls: Mic, Stop, Retry, Fallback Mode */}
            {!isCallProcessing && (
              <div className="mt-7 flex w-full flex-col items-center gap-4">
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleToggleListening(false)}
                    aria-label={phase === 'listening' ? 'Submit spoken reply' : 'Start speaking'}
                    className={cn(
                      'flex size-16 items-center justify-center rounded-full shadow-lg transition-all duration-200 hover:scale-[1.03] active:scale-[0.97]',
                      phase === 'listening'
                        ? 'bg-copper text-white ring-8 ring-copper/20'
                        : 'bg-primary text-primary-foreground',
                    )}
                  >
                    <Mic className="size-6" aria-hidden />
                  </button>

                  {(phase === 'listening' || phase === 'responding' || recordingClip) && (
                    <button
                      type="button"
                      onClick={handleStopCallActivity}
                      aria-label="Stop"
                      className="inline-flex h-11 items-center gap-1.5 rounded-full bg-danger-soft px-4 text-xs font-semibold text-danger transition-colors hover:bg-danger hover:text-white"
                    >
                      <Square className="size-3.5 fill-current" aria-hidden />
                      Stop
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleRetryMic}
                    aria-label="Retry voice recognition"
                    className="inline-flex h-11 items-center gap-1.5 rounded-full bg-surface px-4 text-xs font-semibold text-foreground transition-colors hover:bg-surface/80"
                  >
                    <RotateCw className="size-3.5" aria-hidden />
                    Retry
                  </button>

                  {textInputMode && (
                    <button
                      type="button"
                      onClick={() => void handleToggleClipRecording()}
                      className={cn(
                        'inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors',
                        recordingClip
                          ? 'bg-copper text-white'
                          : 'bg-surface text-foreground hover:bg-surface/80',
                      )}
                    >
                      <Radio className="size-3.5" aria-hidden />
                      {recordingClip ? 'Stop Clip' : 'Record Clip'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setTextInputMode((v) => !v)}
                    aria-label="Toggle text input mode"
                    className={cn(
                      'flex size-11 items-center justify-center rounded-full bg-surface text-muted-foreground transition-colors hover:text-foreground',
                      textInputMode && 'bg-card text-foreground shadow-sm',
                    )}
                  >
                    <Keyboard className="size-4" aria-hidden />
                  </button>
                </div>

                <p className="text-xs font-medium text-muted-foreground">
                  {phase === 'listening'
                    ? 'Listening live (EN / हिन्दी / Hinglish)… Pause or tap Mic when done'
                    : phase === 'responding'
                      ? 'Operator speaking… auto-listening resumes shortly'
                      : textInputMode
                        ? 'Text Input Mode — type below or tap Retry for microphone'
                        : 'Tap the microphone to activate live voice capture'}
                </p>

                {textInputMode && (
                  <form onSubmit={handleTypedSend} className="mt-1 flex w-full max-w-md gap-2">
                    <input
                      value={typedReply}
                      onChange={(e) => setTypedReply(e.target.value)}
                      placeholder="Reply naturally in English, Hindi, or Hinglish..."
                      autoFocus
                      className="h-11 flex-1 rounded-xl bg-card px-4 text-xs shadow-sm outline-none ring-1 ring-border/45 focus:ring-2 focus:ring-primary"
                    />
                    <button
                      type="submit"
                      className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                    >
                      <Send className="size-3.5" aria-hidden />
                      Send
                    </button>
                  </form>
                )}

                {history.length === 0 && (
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                    <span className="text-[11px] text-muted-foreground">Sample Voice Prompts:</span>
                    {DEMO_PROMPTS.map((demo) => (
                      <button
                        key={demo.id}
                        type="button"
                        onClick={() => void submitStudentUtterance(demo.prompt)}
                        className="rounded-full bg-surface/75 px-3 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-surface"
                      >
                        {demo.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* COMPLAINT REVIEW CARD — ALL GENERATED TICKET & AI ANALYSIS FIELDS */}
        {phase === 'review' && analysis && (
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span aria-hidden className="h-0.5 w-6 bg-copper" />
                  <p className="text-[11px] font-semibold tracking-[0.18em] text-copper uppercase">
                    Complaint Review Card
                  </p>
                </div>
                <span className="rounded-full bg-surface px-3 py-1 text-[11px] font-semibold text-navy">
                  {analysis.safetyRisk || emergencyDetected ? 'Safety Risk Flagged' : 'Standard Risk'}
                </span>
              </div>
              <h2 className="font-serif text-2xl font-semibold leading-tight text-foreground sm:text-3xl">
                {collected.title || collected.issueSummary || editTitle}
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                <strong className="font-semibold text-foreground">Executive Summary:</strong>{' '}
                {analysis.executiveSummary ?? analysis.summary}
              </p>
            </div>

            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-surface/55 px-5 py-3.5">
                <dt className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">Category</dt>
                <dd className="mt-1 text-sm font-semibold text-foreground">{analysis.category}</dd>
              </div>

              <div className="rounded-2xl bg-surface/55 px-5 py-3.5">
                <dt className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">Department</dt>
                <dd className="mt-1 text-sm font-semibold text-foreground">
                  {analysis.displayDepartment ?? analysis.department} · {analysis.owner}
                </dd>
              </div>

              <div className="rounded-2xl bg-surface/55 px-5 py-3.5">
                <dt className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">Priority</dt>
                <dd className="mt-1 flex items-center gap-2">
                  <PriorityLabel priority={analysis.priority} pill />
                  {analysis.priorityLabel && analysis.priorityLabel.toLowerCase() === 'emergency' && (
                    <span className="rounded-full bg-danger px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase">
                      Emergency
                    </span>
                  )}
                </dd>
              </div>

              <div className="rounded-2xl bg-surface/55 px-5 py-3.5">
                <dt className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">Location</dt>
                <dd className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <MapPin className="size-3.5 shrink-0 text-copper" aria-hidden />
                  <span>{collected.locationCombined}</span>
                </dd>
              </div>

              <div className="rounded-2xl bg-surface/55 px-5 py-3.5">
                <dt className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                  Affected Area
                </dt>
                <dd className="mt-1 text-sm font-semibold text-foreground">
                  {analysis.affectedArea || collected.affectedArea || collected.locationCombined}
                </dd>
              </div>

              <div className="rounded-2xl bg-surface/55 px-5 py-3.5">
                <dt className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                  Estimated Resolution Time
                </dt>
                <dd className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-copper">
                  <Clock className="size-4" aria-hidden />
                  {analysis.estimatedResolutionText}
                </dd>
              </div>

              <div className="rounded-2xl bg-surface/55 px-5 py-3.5">
                <dt className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">Risk Score</dt>
                <dd className="mt-1 flex items-center gap-2 text-sm font-semibold text-foreground tabular-nums">
                  <span>{analysis.riskScore ?? (analysis.isEmergency ? 94 : 68)} / 100</span>
                </dd>
              </div>

              <div className="rounded-2xl bg-surface/55 px-5 py-3.5">
                <dt className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                  Confidence Score
                </dt>
                <dd className="mt-1 flex items-center gap-2.5 text-sm font-semibold text-success tabular-nums">
                  <span>{Math.round(analysis.confidence * 100)}%</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-card">
                    <span
                      className="block h-full rounded-full bg-success"
                      style={{ width: `${Math.round(analysis.confidence * 100)}%` }}
                    />
                  </span>
                </dd>
              </div>

              {analysis.recommendedAction && (
                <div className="rounded-2xl bg-accent-soft/55 px-5 py-3.5 sm:col-span-2">
                  <dt className="text-[11px] font-medium tracking-wider text-copper uppercase">
                    Recommended Action
                  </dt>
                  <dd className="mt-1 text-xs font-medium leading-relaxed text-foreground">
                    {analysis.recommendedAction}
                  </dd>
                </div>
              )}

              <div className="rounded-2xl bg-surface/55 px-5 py-3.5 sm:col-span-2">
                <dt className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                  Escalation Recommendation
                </dt>
                <dd className="mt-1 text-sm font-semibold text-foreground">
                  {analysis.escalationLevel ?? (analysis.isEmergency ? 'Immediate Emergency Escalation' : 'Standard Department SLA')}
                </dd>
              </div>

              {analysis.similarComplaintSummary && (
                <div className="rounded-2xl bg-surface/55 px-5 py-3.5 sm:col-span-2">
                  <dt className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                    Similar Complaint Summary
                  </dt>
                  <dd className="mt-1 text-xs leading-relaxed text-foreground">
                    {analysis.similarComplaintSummary}
                  </dd>
                </div>
              )}
            </dl>

            {/* Optional Image Upload & Intake Assessment */}
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              onChange={handleDraftImageUpload}
              className="hidden"
            />
            {imageDataUrl && imageName ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Optional Image Assessment Attached
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setImageDataUrl(undefined)
                      setImageName(undefined)
                      setImageSizeBytes(undefined)
                      if (imageInputRef.current) imageInputRef.current.value = ''
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-danger-soft px-2.5 py-1 text-[11px] font-semibold text-danger"
                  >
                    <Trash2 className="size-3" aria-hidden />
                    Remove Image
                  </button>
                </div>
                <ImageAssessmentPanel
                  report={buildImageAssessmentReport({
                    imageName,
                    fileSizeBytes: imageSizeBytes,
                    title: collected.title || collected.issueSummary || editTitle,
                    location: collected.locationCombined || editBuilding,
                    details: collected.rawDetails || editDetails,
                    analysis,
                  })}
                  imageDataUrl={imageDataUrl}
                  complaintTitle={collected.title || collected.issueSummary || editTitle}
                  complaintLocation={collected.locationCombined || editBuilding}
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-surface/35 px-4 py-3 text-xs font-medium text-muted-foreground transition-colors hover:border-copper hover:bg-surface/65 hover:text-foreground"
              >
                <Camera className="size-4 text-copper" aria-hidden />
                <span>Attach optional image for intake assessment (manual review)</span>
                <Upload className="size-3.5" aria-hidden />
              </button>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPhase('editing')}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-surface px-4 text-xs font-semibold text-foreground transition-colors hover:bg-surface/80"
                >
                  <PencilLine className="size-4" aria-hidden />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleCancelTicket()}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-danger-soft px-4 text-xs font-semibold text-danger transition-colors hover:bg-danger hover:text-white"
                >
                  <XCircle className="size-4" aria-hidden />
                  Cancel
                </button>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleFinalSubmit}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <CheckCircle2 className="size-4" aria-hidden />
                )}
                Submit Complaint
              </button>
            </div>
          </div>
        )}

        {/* INLINE EDIT PANEL */}
        {phase === 'editing' && (
          <form onSubmit={handleReanalyzeEdits} className="flex flex-col gap-5">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.16em] text-copper uppercase">Edit Details</p>
              <h2 className="mt-1 font-serif text-2xl font-semibold">Refine Ticket Information</h2>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="voice-edit-title" className="text-xs font-semibold">
                Title
              </label>
              <input
                id="voice-edit-title"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="h-11 rounded-xl bg-card px-4 text-sm outline-none ring-1 ring-border/45 focus:ring-2 focus:ring-primary"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <label htmlFor="voice-edit-building" className="text-xs font-semibold">
                  Building
                </label>
                <select
                  id="voice-edit-building"
                  value={editBuilding}
                  onChange={(e) => setEditBuilding(e.target.value)}
                  className="h-11 rounded-xl bg-card px-3 text-sm outline-none ring-1 ring-border/45 focus:ring-2 focus:ring-primary"
                >
                  {campusBuildings.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="voice-edit-spot" className="text-xs font-semibold">
                  Exact Area / Room
                </label>
                <input
                  id="voice-edit-spot"
                  value={editSpot}
                  onChange={(e) => setEditSpot(e.target.value)}
                  placeholder="Room 214 / Second floor"
                  className="h-11 rounded-xl bg-card px-4 text-sm outline-none ring-1 ring-border/45 focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="voice-edit-details" className="text-xs font-semibold">
                Summary &amp; Voice Notes
              </label>
              <textarea
                id="voice-edit-details"
                rows={3}
                value={editDetails}
                onChange={(e) => setEditDetails(e.target.value)}
                className="rounded-xl bg-card p-3.5 text-sm outline-none ring-1 ring-border/45 focus:ring-2 focus:ring-primary"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs font-semibold text-danger">
              <input
                type="checkbox"
                checked={editEmergency}
                onChange={(e) => setEditEmergency(e.target.checked)}
                className="size-4 rounded accent-danger"
              />
              Mark as Critical Emergency Hazard
            </label>

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPhase('review')}
                className="h-10 rounded-xl bg-surface px-4 text-xs font-semibold"
              >
                Back to Review
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                {submitting && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                Update Ticket
              </button>
            </div>
          </form>
        )}

        {/* DISPATCH CONFIRMATION */}
        {phase === 'submitted' && analysis && (
          <div className="flex flex-col items-center py-6 text-center">
            <div className="flex size-20 items-center justify-center rounded-full bg-success-soft text-success shadow-sm">
              <CheckCircle2 className="size-10" aria-hidden />
            </div>
            <p className="mt-5 font-mono text-xs font-semibold tracking-[0.18em] text-copper uppercase">
              Ticket {createdTicketId} Stored in Supabase
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold text-foreground">
              Dispatched to {analysis.department}
            </h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              Assigned to <strong>{analysis.owner}</strong> ({analysis.priority.toUpperCase()} priority). Voice transcript,
              conversation history, AI analysis, and confirmation status saved.
            </p>
            <button
              type="button"
              onClick={() => {
                const id = createdTicketId
                handleEndCall()
                if (id && onCompletedTicket) onCompletedTicket(id)
              }}
              className="mt-7 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Track Complaint Live
            </button>
          </div>
        )}
      </div>
    </dialog>
  )
}
