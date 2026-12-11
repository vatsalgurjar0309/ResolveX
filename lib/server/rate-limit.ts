const buckets = new Map<string, number[]>()

export function checkStudentRateLimit(
  studentId: string,
  namespace: string,
  maxRequests = 12,
  windowMs = 60_000,
): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
  const key = `${namespace}:${studentId}`
  const now = Date.now()
  const cutoff = now - windowMs
  const timestamps = (buckets.get(key) ?? []).filter((ts) => ts > cutoff)

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000))
    buckets.set(key, timestamps)
    return { allowed: false, retryAfterSeconds }
  }

  timestamps.push(now)
  buckets.set(key, timestamps)

  if (buckets.size > 5000) {
    for (const [k, arr] of buckets.entries()) {
      const fresh = arr.filter((ts) => ts > cutoff)
      if (fresh.length === 0) buckets.delete(k)
      else buckets.set(k, fresh)
    }
  }

  return { allowed: true }
}
