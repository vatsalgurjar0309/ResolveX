import { z } from 'zod'

export type LocationErrorCode =
  | 'LOCATION_REQUIRED'
  | 'LOCATION_INVALID'
  | 'LOCATION_STALE'
  | 'LOCATION_LOW_ACCURACY'
  | 'LOCATION_OUTSIDE_CAMPUS'
  | 'LOCATION_BOUNDARY_OVERLAP'
  | 'LOCATION_CONFIG_INVALID'

export interface GeofenceConfig {
  campusLat: number
  campusLng: number
  radiusMeters: number
  maxAccuracyMeters: number
  maxSampleAgeSeconds: number
}

export const campusLocationSampleSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  accuracyMeters: z.number().finite().positive().max(100_000),
  timestampMs: z.number().finite().positive(),
})

export type ValidatedLocationSample = z.infer<typeof campusLocationSampleSchema>

export type GeofenceValidationResult =
  | { ok: true; distanceMeters: number; radiusMeters: number; accuracyMeters: number }
  | { ok: false; code: LocationErrorCode; status: number; error: string }

const CLOCK_SKEW_TOLERANCE_MS = 30_000
const EARTH_RADIUS_METERS = 6_371_000

function parseEnvNumber(raw: string | undefined): number | null {
  if (!raw || !raw.trim()) return null
  const num = Number(raw.trim())
  return Number.isFinite(num) ? num : null
}

export function loadGeofenceConfig():
  | { ok: true; config: GeofenceConfig }
  | { ok: false; error: string } {
  const campusLat = parseEnvNumber(process.env.CAMPUS_LATITUDE)
  const campusLng = parseEnvNumber(process.env.CAMPUS_LONGITUDE)
  const radiusMeters = parseEnvNumber(process.env.CAMPUS_RADIUS_METERS)
  const maxAccuracyMeters = parseEnvNumber(process.env.CAMPUS_MAX_ACCURACY_METERS)
  const maxSampleAgeSeconds = parseEnvNumber(process.env.CAMPUS_MAX_SAMPLE_AGE_SECONDS)

  const invalidVars: string[] = []
  if (campusLat === null || campusLat < -90 || campusLat > 90) invalidVars.push('CAMPUS_LATITUDE')
  if (campusLng === null || campusLng < -180 || campusLng > 180) invalidVars.push('CAMPUS_LONGITUDE')
  if (radiusMeters === null || radiusMeters <= 0) invalidVars.push('CAMPUS_RADIUS_METERS')
  if (maxAccuracyMeters === null || maxAccuracyMeters <= 0) invalidVars.push('CAMPUS_MAX_ACCURACY_METERS')
  if (maxSampleAgeSeconds === null || maxSampleAgeSeconds <= 0) invalidVars.push('CAMPUS_MAX_SAMPLE_AGE_SECONDS')

  if (invalidVars.length > 0) {
    return {
      ok: false,
      error: `Campus location verification service is unavailable: missing or invalid server geofence configuration (${invalidVars.join(', ')}).`,
    }
  }

  return {
    ok: true,
    config: {
      campusLat: campusLat!,
      campusLng: campusLng!,
      radiusMeters: radiusMeters!,
      maxAccuracyMeters: maxAccuracyMeters!,
      maxSampleAgeSeconds: maxSampleAgeSeconds!,
    },
  }
}

export function calculateHaversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return EARTH_RADIUS_METERS * c
}

export function validateCampusLocationSample(
  rawSample: unknown,
  nowMs = Date.now(),
): GeofenceValidationResult {
  const configRes = loadGeofenceConfig()
  if (!configRes.ok) {
    return {
      ok: false,
      code: 'LOCATION_CONFIG_INVALID',
      status: 503,
      error: configRes.error,
    }
  }

  if (rawSample === undefined || rawSample === null) {
    return {
      ok: false,
      code: 'LOCATION_REQUIRED',
      status: 400,
      error: 'A fresh campus location check is required before continuing.',
    }
  }

  const parsed = campusLocationSampleSchema.safeParse(rawSample)
  if (!parsed.success) {
    return {
      ok: false,
      code: 'LOCATION_INVALID',
      status: 400,
      error: 'Invalid location reading. Please retry location verification.',
    }
  }

  const sample = parsed.data
  const { campusLat, campusLng, radiusMeters, maxAccuracyMeters, maxSampleAgeSeconds } = configRes.config

  const ageMs = nowMs - sample.timestampMs
  if (ageMs > maxSampleAgeSeconds * 1000 || sample.timestampMs - nowMs > CLOCK_SKEW_TOLERANCE_MS) {
    return {
      ok: false,
      code: 'LOCATION_STALE',
      status: 400,
      error: 'Location reading expired. Please capture a fresh location check and retry.',
    }
  }

  if (sample.accuracyMeters > maxAccuracyMeters) {
    return {
      ok: false,
      code: 'LOCATION_LOW_ACCURACY',
      status: 403,
      error: `Location accuracy (${Math.round(sample.accuracyMeters)}m) is too low. Enable high-accuracy GPS and retry.`,
    }
  }

  const distanceMeters = calculateHaversineMeters(
    sample.latitude,
    sample.longitude,
    campusLat,
    campusLng,
  )

  if (distanceMeters > radiusMeters) {
    return {
      ok: false,
      code: 'LOCATION_OUTSIDE_CAMPUS',
      status: 403,
      error: 'You appear to be outside the campus boundary. Student reporting is only available on campus.',
    }
  }

  if (distanceMeters + sample.accuracyMeters > radiusMeters) {
    return {
      ok: false,
      code: 'LOCATION_BOUNDARY_OVERLAP',
      status: 403,
      error: 'Your location reading overlaps the campus boundary. Move slightly inward or retry with a more accurate GPS fix.',
    }
  }

  return {
    ok: true,
    distanceMeters: Math.round(distanceMeters),
    radiusMeters,
    accuracyMeters: Math.round(sample.accuracyMeters),
  }
}
