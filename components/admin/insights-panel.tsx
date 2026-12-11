'use client'

import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, Sparkles } from 'lucide-react'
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
    void load()
  }, [load])

  return (
    <section
      aria-label="Campus Intelligence & Executive Brief"
      className="rounded-xl border border-[#303C32] bg-[#19211C] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#303C32] pb-4">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-[#D5F64A]" aria-hidden />
          <h2 className="text-base font-bold text-[#F5F5ED]">Campus Intelligence &amp; Executive Brief</h2>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#303C32] bg-[#111714] px-3 text-xs font-semibold text-[#F5F5ED] transition-colors hover:border-[#D5F64A]/50 disabled:opacity-60"
        >
          <RefreshCw className={cn('size-3.5 text-[#D5F64A]', loading && 'animate-spin')} aria-hidden />
          Refresh brief
        </button>
      </div>

      {error ? (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-[#F87171]/35 bg-[#F87171]/10 px-4 py-3 text-xs text-[#F87171]">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="font-bold underline">
            Retry
          </button>
        </div>
      ) : loading && !data ? (
        <div className="mt-4 space-y-2.5">
          <div className="h-6 w-2/3 animate-pulse rounded bg-[#101713]" />
          <div className="h-4 w-full animate-pulse rounded bg-[#101713]" />
          <div className="h-4 w-4/5 animate-pulse rounded bg-[#101713]" />
        </div>
      ) : data ? (
        <div className="mt-4 flex flex-col gap-5">
          <p className="text-base font-bold leading-snug text-[#F5F5ED] sm:text-lg">{data.headline}</p>

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="flex flex-col gap-4 lg:col-span-7">
              {data.summaryBullets && data.summaryBullets.length > 0 && (
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#A3ACA5]">
                    Executive Summary
                  </p>
                  <ul className="space-y-2">
                    {data.summaryBullets.map((bullet, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-xs leading-relaxed text-[#F5F5ED]/90 sm:text-sm">
                        <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#D5F64A]" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {data.findings.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-3">
                  {data.findings.slice(0, 3).map((f) => (
                    <div
                      key={f.title}
                      className="rounded-lg border border-[#303C32] bg-[#101713] p-3.5"
                    >
                      <p className="text-xs font-bold text-[#F5F5ED]">{f.title}</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#A3ACA5]">{f.detail}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {data.recommendations && data.recommendations.length > 0 && (
              <div className="rounded-lg border border-[#303C32] bg-[#101713] p-4 lg:col-span-5">
                <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#D5F64A]">
                  Recommended Actions
                </p>
                <ol className="space-y-2.5">
                  {data.recommendations.slice(0, 4).map((act, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs leading-relaxed text-[#F5F5ED]/90">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#D5F64A]/15 font-mono text-[10px] font-bold text-[#D5F64A]">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="font-medium text-[#F5F5ED]">{act.action}</p>
                        {(act.owner || act.impact) && (
                          <p className="mt-0.5 text-[11px] text-[#A3ACA5]">
                            {act.owner}
                            {act.owner && act.impact ? ' · ' : ''}
                            {act.impact}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </section>
  )
}
