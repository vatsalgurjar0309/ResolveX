'use client'

import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AdminInsights } from '@/lib/types'

interface MetricsInput {
  total: number
  active: number
  resolved: number
  emergencyCount: number
  escalatedCount: number
  healthScore: number
  departments: { name: string; open: number; avgHours: number; sla: number }[]
  topLocations: { location: string; count: number }[]
}

export function InsightsPanel({ metrics }: { metrics: MetricsInput }) {
  const [data, setData] = useState<(AdminInsights & { engine?: string }) | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const metricsKey = JSON.stringify(metrics)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const payload = JSON.parse(metricsKey) as MetricsInput
      const res = await fetch('/api/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? 'Could not refresh executive brief.')
      setData(json)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach operations brief service.')
    } finally {
      setLoading(false)
    }
  }, [metricsKey])

  useEffect(() => {
    load()
  }, [load])

  return (
    <section
      aria-label="AI Executive Brief"
      className="rounded-3xl bg-gradient-to-br from-card via-card to-surface/55 p-8 shadow-[0_18px_48px_-16px_rgba(19,38,56,0.09)] sm:p-11"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span aria-hidden className="h-0.5 w-7 bg-copper" />
          <p className="text-[11px] font-semibold tracking-[0.18em] text-copper uppercase">
            AI Executive Brief
          </p>
        </div>

        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-surface px-4 text-xs font-semibold text-foreground transition-colors hover:bg-surface/80 disabled:opacity-60"
        >
          <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} aria-hidden />
          Refresh Brief
        </button>
      </div>

      {error ? (
        <div className="mt-6 rounded-2xl bg-danger-soft/70 px-5 py-4 text-xs text-danger">{error}</div>
      ) : loading && !data ? (
        <div className="mt-7 flex flex-col gap-3">
          <div className="h-8 w-2/3 animate-pulse rounded-xl bg-surface" />
          <div className="h-4 w-full animate-pulse rounded-lg bg-surface" />
          <div className="h-4 w-4/5 animate-pulse rounded-lg bg-surface" />
        </div>
      ) : data ? (
        <div className="mt-7 flex flex-col gap-9">
          {/* Editorial Headline */}
          <h2 className="max-w-4xl font-serif text-2xl font-semibold leading-tight tracking-tight text-foreground sm:text-3xl lg:text-4xl">
            {data.headline}
          </h2>

          {/* Two-Column Executive Intelligence Grid */}
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Left: AI Executive Summary & Key Findings */}
            <div className="flex flex-col gap-7 lg:col-span-7">
              {data.summaryBullets && data.summaryBullets.length > 0 && (
                <div>
                  <p className="mb-3.5 text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
                    Executive Summary
                  </p>
                  <ul className="flex flex-col gap-3">
                    {data.summaryBullets.map((bullet, i) => (
                      <li key={i} className="flex items-start gap-3 text-sm leading-relaxed text-foreground/90">
                        <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-copper" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {data.findings.length > 0 && (
                <div>
                  <p className="mb-3.5 text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
                    Key Risk &amp; Operations Signals
                  </p>
                  <div className="grid gap-3.5 sm:grid-cols-3">
                    {data.findings.slice(0, 3).map((f) => (
                      <div
                        key={f.title}
                        className="flex flex-col gap-2 rounded-2xl bg-surface/55 p-4 transition-colors hover:bg-surface/80"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                            {f.department}
                          </span>
                          <span
                            className={cn(
                              'size-2 rounded-full',
                              f.severity === 'risk'
                                ? 'bg-danger'
                                : f.severity === 'watch'
                                  ? 'bg-warning'
                                  : 'bg-success',
                            )}
                          />
                        </div>
                        <p className="text-xs font-semibold leading-snug text-foreground">{f.title}</p>
                        <p className="text-xs leading-relaxed text-muted-foreground">{f.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right: Recommended Priority & Action Plan */}
            <div className="flex flex-col gap-6 lg:col-span-5">
              {data.recommendedPriority && (
                <div className="rounded-2xl bg-accent-soft/55 p-6">
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-copper uppercase">
                    Recommended Priority
                  </p>
                  <p className="mt-2 font-serif text-lg font-semibold leading-snug text-foreground sm:text-xl">
                    {data.recommendedPriority}
                  </p>
                </div>
              )}

              {data.recommendations.length > 0 && (
                <div className="rounded-2xl bg-surface/50 p-6">
                  <p className="mb-3.5 text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
                    Department Action Plan
                  </p>
                  <ul className="flex flex-col gap-4">
                    {data.recommendations.slice(0, 3).map((rec, i) => (
                      <li key={i} className="flex flex-col gap-1 text-xs">
                        <p className="font-semibold text-foreground">{rec.action}</p>
                        <p className="text-muted-foreground">
                          <span className="font-medium text-copper">{rec.owner}</span> · {rec.impact}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}
