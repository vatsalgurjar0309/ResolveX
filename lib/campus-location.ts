export interface CampusLocationSample {
  latitude: number
  longitude: number
  accuracyMeters: number
  timestampMs: number
}

export type LocationCheckState =
  | 'idle'
  | 'checking'
  | 'on_campus'
  | 'outside_campus'
  | 'low_accuracy'
  | 'boundary_overlap'
  | 'permission_blocked'
  | 'timeout'
  | 'unsupported'
  | 'insecure'
  | 'service_error'

export type BrowserLocationResult =
  | { ok: true; sample: CampusLocationSample }
  | { ok: false; state: LocationCheckState; error: string }

export class ApiActionError extends Error {
  code?: string
  status: number

  constructor(message: string, status = 400, code?: string) {
    super(message)
    this.name = 'ApiActionError'
    this.status = status
    this.code = code
  }
}

export function isLocationErrorCode(code?: string): boolean {
  return Boolean(code && code.startsWith('LOCATION_'))
}

export function mapServerLocationCodeToState(code?: string): LocationCheckState {
  switch (code) {
    case 'LOCATION_OUTSIDE_CAMPUS':
      return 'outside_campus'
    case 'LOCATION_LOW_ACCURACY':
      return 'low_accuracy'
    case 'LOCATION_BOUNDARY_OVERLAP':
      return 'boundary_overlap'
    case 'LOCATION_STALE':
      return 'timeout'
    case 'LOCATION_CONFIG_INVALID':
    case 'LOCATION_REQUIRED':
    case 'LOCATION_INVALID':
    default:
      return 'service_error'
  }
}

export function isSecureLocationContext(): boolean {
  if (typeof window === 'undefined') return false
  if (window.isSecureContext) return true
  const host = window.location.hostname
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]'
}

export async function requestFreshBrowserLocation(timeoutMs = 12_000): Promise<BrowserLocationResult> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      ok: false,
      state: 'unsupported',
      error: 'Location access is only available in a browser.',
    }
  }

  if (!isSecureLocationContext()) {
    return {
      ok: false,
      state: 'insecure',
      error: 'Campus location verification requires HTTPS (or localhost during development).',
    }
  }

  if (!('geolocation' in navigator) || typeof navigator.geolocation.getCurrentPosition !== 'function') {
    return {
      ok: false,
      state: 'unsupported',
      error: 'Your browser does not support geolocation. Try a modern browser with location services enabled.',
    }
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          ok: true,
          sample: {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracyMeters: pos.coords.accuracy,
            timestampMs: typeof pos.timestamp === 'number' && pos.timestamp > 0 ? pos.timestamp : Date.now(),
          },
        })
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          resolve({
            ok: false,
            state: 'permission_blocked',
            error: 'Location permission is blocked. Enable location access for this site in your browser settings and retry.',
          })
          return
        }
        if (err.code === err.TIMEOUT) {
          resolve({
            ok: false,
            state: 'timeout',
            error: 'Location request timed out. Move near a window or outdoors for a clearer GPS fix and retry.',
          })
          return
        }
        resolve({
          ok: false,
          state: 'low_accuracy',
          error: 'Could not determine an accurate campus position. Turn on High Accuracy location and retry.',
        })
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 0,
      },
    )
  })
}

export async function verifyCampusLocationOnServer(
  sample: CampusLocationSample,
): Promise<{ ok: true } | { ok: false; state: LocationCheckState; code?: string; error: string }> {
  try {
    const res = await fetch('/api/campus/verify-location', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ locationCheck: sample }),
    })
    const json = (await res.json().catch(() => null)) as {
      ok?: boolean
      code?: string
      error?: string
    } | null

    if (!res.ok || !json?.ok) {
      return {
        ok: false,
        state: mapServerLocationCodeToState(json?.code),
        code: json?.code,
        error: json?.error || 'Could not verify your campus location.',
      }
    }

    return { ok: true }
  } catch {
    return {
      ok: false,
      state: 'service_error',
      error: 'Unable to reach the campus verification service. Please check your connection and retry.',
    }
  }
}
