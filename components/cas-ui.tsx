import { AlertTriangle, ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  escalationTierMeta,
  priorityMeta,
  statusMeta,
  type EscalationTier,
  type Priority,
  type Status,
} from '@/lib/types'

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-3">
        {eyebrow && (
          <div className="flex items-center gap-3">
            <span aria-hidden className="h-0.5 w-8 bg-copper" />
            <p className="text-[11px] font-semibold tracking-[0.18em] text-copper uppercase">{eyebrow}</p>
          </div>
        )}
        <h1 className="font-serif text-4xl font-semibold tracking-tight text-balance text-foreground sm:text-5xl sm:leading-[1.08]">
          {title}
        </h1>
        {description && (
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground text-pretty sm:text-base">{description}</p>
        )}
      </div>
      {action && <div className="flex shrink-0 flex-wrap items-center gap-3">{action}</div>}
    </div>
  )
}

export function StatusBadge({ status, size = 'md' }: { status: Status; size?: 'md' | 'lg' }) {
  const meta = statusMeta[status]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full font-medium whitespace-nowrap transition-colors',
        size === 'lg' ? 'px-4 py-1.5 text-sm' : 'px-3 py-1 text-xs',
        meta.className,
      )}
    >
      <span aria-hidden className={cn('rounded-full', size === 'lg' ? 'size-2' : 'size-1.5', meta.dot)} />
      {meta.label}
    </span>
  )
}

export function PriorityLabel({ priority, pill = false }: { priority: Priority; pill?: boolean }) {
  const meta = priorityMeta[priority]
  const bars = 4 - meta.rank
  if (pill) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-semibold whitespace-nowrap',
          meta.badgeClass,
        )}
      >
        {priority === 'critical' && <AlertTriangle className="size-3" aria-hidden />}
        {meta.label}
      </span>
    )
  }
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap', meta.className)}>
      <span aria-hidden className="flex items-end gap-px">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn('w-0.75 rounded-sm', i < bars ? 'bg-current' : 'bg-border')}
            style={{ height: 4 + i * 2.5 }}
          />
        ))}
      </span>
      {meta.label}
    </span>
  )
}

export function EscalationBadge({ tier }: { tier: EscalationTier }) {
  if (tier === 0) return null
  const meta = escalationTierMeta[tier]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-semibold whitespace-nowrap',
        meta.badgeClass,
      )}
    >
      <ShieldAlert className="size-3" aria-hidden />
      {meta.label}
    </span>
  )
}

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <section
      className={cn(
        'rounded-3xl bg-card shadow-[0_14px_40px_-16px_rgba(19,38,56,0.08)] transition-all duration-300',
        className,
      )}
    >
      {children}
    </section>
  )
}

export function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string
  value: React.ReactNode
  hint?: string
  tone?: 'success' | 'danger' | 'warning' | 'copper'
}) {
  return (
    <div className="flex flex-col gap-2 py-1">
      <p className="text-xs font-medium tracking-wide text-muted-foreground">{label}</p>
      <p className="font-serif text-4xl font-semibold tracking-tight tabular-nums text-foreground sm:text-[2.65rem]">
        {value}
      </p>
      {hint && (
        <p
          className={cn(
            'text-xs text-muted-foreground',
            tone === 'success' && 'font-medium text-success',
            tone === 'danger' && 'font-medium text-danger',
            tone === 'warning' && 'font-medium text-warning',
            tone === 'copper' && 'font-medium text-copper',
          )}
        >
          {hint}
        </p>
      )}
    </div>
  )
}
