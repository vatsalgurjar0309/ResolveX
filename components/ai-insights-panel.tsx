import { cn } from '@/lib/utils'

export interface InsightRow {
  label: string
  value: string
  tone?: 'default' | 'copper' | 'danger' | 'success'
}

export function AiInsightsPanel({
  eyebrow = 'AI Insights',
  headline,
  subtext,
  metrics,
  observations,
  confidencePct,
  action,
  className,
}: {
  eyebrow?: string
  headline: string
  subtext?: string
  metrics: InsightRow[]
  observations?: string[]
  confidencePct?: number
  action?: React.ReactNode
  className?: string
}) {
  const clampedConfidence =
    typeof confidencePct === 'number' ? Math.max(0, Math.min(100, Math.round(confidencePct))) : undefined

  return (
    <aside
      aria-label={eyebrow}
      className={cn(
        'rounded-3xl bg-gradient-to-br from-card via-card to-surface/45 p-8 shadow-[0_14px_40px_-16px_rgba(19,38,56,0.08)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_20px_48px_-16px_rgba(19,38,56,0.12)] sm:p-9',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="h-0.5 w-5 bg-copper" />
          <p className="text-[11px] font-semibold tracking-[0.16em] text-copper uppercase">{eyebrow}</p>
        </div>
        <div className="flex items-center gap-3">
          {typeof clampedConfidence === 'number' && (
            <span className="text-xs font-semibold tabular-nums text-navy">
              {clampedConfidence}% confidence
            </span>
          )}
          {action}
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-2.5">
        <h3 className="font-serif text-xl font-semibold leading-snug tracking-tight text-foreground sm:text-2xl">
          {headline}
        </h3>
        {subtext && <p className="text-sm leading-relaxed text-muted-foreground">{subtext}</p>}
      </div>

      {typeof clampedConfidence === 'number' && (
        <div className="mt-5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full bg-copper transition-all duration-700 ease-out"
              style={{ width: `${clampedConfidence}%` }}
            />
          </div>
        </div>
      )}

      {observations && observations.length > 0 && (
        <ul className="mt-5 flex flex-col gap-2">
          {observations.map((obs, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground/85">
              <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-copper/80" />
              <span>{obs}</span>
            </li>
          ))}
        </ul>
      )}

      {metrics.length > 0 && (
        <dl className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {metrics.map((m) => (
            <div
              key={m.label}
              className="flex flex-col gap-1.5 rounded-2xl bg-surface/50 px-4 py-3.5 transition-colors hover:bg-surface/75"
            >
              <dt className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                {m.label}
              </dt>
              <dd
                className={cn(
                  'text-sm font-semibold text-foreground',
                  m.tone === 'copper' && 'text-copper',
                  m.tone === 'danger' && 'text-danger',
                  m.tone === 'success' && 'text-success',
                )}
              >
                {m.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </aside>
  )
}
