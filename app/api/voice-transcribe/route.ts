import { NextResponse } from 'next/server'
import { GoogleGenAI } from '@google/genai'
import { z } from 'zod'
import { getServerSession } from '@/lib/auth-session'
import { checkStudentRateLimit } from '@/lib/server/rate-limit'

const MAX_AUDIO_BYTES = 3_000_000 // 3 MB raw audio cap (~45s compressed webm/mp4)
const MAX_DURATION_SECONDS = 45
const TRANSCRIBE_TIMEOUT_MS = 15_000

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/mpeg',
  'audio/aac',
  'audio/x-m4a',
  'audio/m4a',
])

const requestSchema = z.object({
  audioBase64: z.string().min(16, 'Audio recording is empty.'),
  mimeType: z.string().min(3, 'Audio MIME type is required.'),
  durationSeconds: z.number().finite().min(0).max(MAX_DURATION_SECONDS).optional(),
  languageHint: z.enum(['en-IN', 'hi-IN']).optional(),
})

function normalizeAudioMimeType(rawMime: string): string | null {
  const base = rawMime.split(';')[0]?.trim().toLowerCase()
  if (!base) return null
  if (base === 'audio/m4a' || base === 'audio/x-m4a') return 'audio/mp4'
  return ALLOWED_AUDIO_MIME_TYPES.has(base) ? base : null
}

function stripDataUrlPrefix(raw: string): string {
  const idx = raw.indexOf('base64,')
  return idx >= 0 ? raw.slice(idx + 7).trim() : raw.trim()
}

export async function POST(req: Request) {
  const session = await getServerSession()
  if (!session || session.role !== 'student') {
    return NextResponse.json(
      { ok: false, code: 'UNAUTHORIZED', error: 'Sign in as a student to transcribe voice recordings.' },
      { status: 401 },
    )
  }

  const rate = checkStudentRateLimit(session.userId, 'voice-transcribe', 10, 60_000)
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: 'RATE_LIMITED',
        error: `Too many transcription requests. Please wait ${rate.retryAfterSeconds}s and try again.`,
      },
      { status: 429 },
    )
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json(
      { ok: false, code: 'BAD_REQUEST', error: 'Invalid JSON request body.' },
      { status: 400 },
    )
  }

  const parsed = requestSchema.safeParse(body)
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || 'Invalid audio payload.'
    return NextResponse.json(
      { ok: false, code: 'BAD_REQUEST', error: firstIssue },
      { status: 400 },
    )
  }

  const normalizedMime = normalizeAudioMimeType(parsed.data.mimeType)
  if (!normalizedMime) {
    return NextResponse.json(
      { ok: false, code: 'UNSUPPORTED_MEDIA', error: 'Unsupported audio format. Please use WebM, MP4, OGG, WAV, or MP3.' },
      { status: 400 },
    )
  }

  const cleanBase64 = stripDataUrlPrefix(parsed.data.audioBase64)
  // Quick upper bound check before decoding
  if (cleanBase64.length > Math.ceil((MAX_AUDIO_BYTES * 4) / 3) + 64) {
    return NextResponse.json(
      { ok: false, code: 'PAYLOAD_TOO_LARGE', error: 'Audio recording exceeds the 3 MB / 45-second limit.' },
      { status: 413 },
    )
  }

  const decodedBytes = Buffer.from(cleanBase64, 'base64')
  if (decodedBytes.length < 256 || decodedBytes.length > MAX_AUDIO_BYTES) {
    return NextResponse.json(
      {
        ok: false,
        code: decodedBytes.length > MAX_AUDIO_BYTES ? 'PAYLOAD_TOO_LARGE' : 'BAD_REQUEST',
        error:
          decodedBytes.length > MAX_AUDIO_BYTES
            ? 'Audio recording exceeds the 3 MB / 45-second limit.'
            : 'Audio recording was too short or empty. Please speak clearly and try again.',
      },
      { status: decodedBytes.length > MAX_AUDIO_BYTES ? 413 : 400 },
    )
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey || apiKey.length <= 8) {
    return NextResponse.json(
      {
        ok: false,
        code: 'UNAVAILABLE',
        error: 'Server audio transcription is unavailable. Please use live browser speech or type your message.',
      },
      { status: 503 },
    )
  }

  const ai = new GoogleGenAI({ apiKey })
  const primaryModel = process.env.GEMINI_VOICE_MODEL?.trim() || 'gemini-3.5-flash-lite'
  const candidateModels = Array.from(new Set([primaryModel, 'gemini-2.5-flash-lite', 'gemini-2.5-flash']))
  const deadline = Date.now() + TRANSCRIBE_TIMEOUT_MS
  const langLabel = parsed.data.languageHint === 'hi-IN' ? 'Hindi, Hinglish, or English' : 'English or Hinglish'

  const prompt = `Transcribe the spoken campus maintenance/support report from this audio clip.
Language hint: ${langLabel}.
Rules:
- Output ONLY the exact words spoken by the student, preserving building names, block letters, room numbers, and Hinglish terms faithfully.
- Do not add commentary, labels, quotes, timestamps, or assistant replies.
- If the audio contains only silence or unintelligible noise, return an empty string.`

  let lastError = 'Audio transcription failed. Please try again or type your message.'
  let lastStatus = 503

  for (const model of candidateModels) {
    const remainingMs = deadline - Date.now()
    if (remainingMs < 1_000) {
      lastError = 'Audio transcription timed out. Please try a shorter recording or type your message.'
      lastStatus = 504
      break
    }

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), remainingMs)
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: normalizedMime,
                  data: cleanBase64,
                },
              },
            ],
          },
        ],
        config: {
          temperature: 0,
          maxOutputTokens: 300,
          abortSignal: controller.signal,
        },
      })

      const transcript = (response.text ?? '').replace(/^["'\s]+|["'\s]+$/g, '').trim()
      if (!transcript) {
        return NextResponse.json(
          {
            ok: false,
            code: 'NO_SPEECH',
            error: 'No clear speech detected in the recording. Please speak closer to the mic or type your message.',
          },
          { status: 422 },
        )
      }

      return NextResponse.json({
        ok: true,
        transcript,
        model,
        engine: 'gemini-voice-transcribe',
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      if (/abort|timeout/i.test(msg)) {
        lastError = 'Audio transcription timed out. Please try again or type your message.'
        lastStatus = 504
        break
      }
      if (/403|PERMISSION_DENIED|BILLING/i.test(msg)) {
        lastError = 'Audio transcription service is temporarily unavailable. Please type your message or use live mic captions.'
        lastStatus = 503
        break
      }
      if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
        lastError = 'Audio transcription is busy right now. Please try again in a moment or type your message.'
        lastStatus = 429
        break
      }
      if (/404|NOT_FOUND/i.test(msg)) {
        // Try next candidate model
        continue
      }
      lastError = 'Could not transcribe the recording. Please try again or type your message.'
      lastStatus = 503
    } finally {
      clearTimeout(timer)
    }
  }

  return NextResponse.json(
    { ok: false, code: 'TRANSCRIPTION_FAILED', error: lastError },
    { status: lastStatus },
  )
}
