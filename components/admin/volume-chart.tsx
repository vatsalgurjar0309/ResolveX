'use client'

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

function EditorialTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: Array<{ name?: string; value?: number; color?: string }>
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-2xl bg-card px-4 py-3 text-xs shadow-[0_14px_34px_-10px_rgba(19,38,56,0.18)]">
      <p className="font-semibold text-foreground">{label}</p>
      <div className="mt-1.5 flex flex-col gap-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-full" style={{ backgroundColor: entry.color || '#132638' }} />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-foreground tabular-nums">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function VolumeChart({
  data,
  variant = 'area',
}: {
  data: { period: string; submitted: number; resolved: number }[]
  variant?: 'area' | 'bar'
}) {
  if (variant === 'bar') {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={6} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e7dfd3" vertical={false} />
          <XAxis dataKey="period" tick={{ fill: '#5b6776', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: '#5b6776', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip content={<EditorialTooltip />} cursor={{ fill: 'rgba(239, 232, 218, 0.45)' }} />
          <Bar
            dataKey="submitted"
            name="Submitted"
            fill="#b5683a"
            radius={[6, 6, 0, 0]}
            maxBarSize={18}
            animationDuration={550}
          />
          <Bar
            dataKey="resolved"
            name="Resolved"
            fill="#132638"
            radius={[6, 6, 0, 0]}
            maxBarSize={18}
            animationDuration={550}
          />
        </BarChart>
      </ResponsiveContainer>
    )
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
        <defs>
          <linearGradient id="gradSubmitted" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#b5683a" stopOpacity={0.28} />
            <stop offset="95%" stopColor="#b5683a" stopOpacity={0.0} />
          </linearGradient>
          <linearGradient id="gradResolved" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#132638" stopOpacity={0.22} />
            <stop offset="95%" stopColor="#132638" stopOpacity={0.0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e7dfd3" vertical={false} />
        <XAxis dataKey="period" tick={{ fill: '#5b6776', fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: '#5b6776', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
        <Tooltip content={<EditorialTooltip />} />
        <Area
          type="monotone"
          dataKey="submitted"
          name="Submitted"
          stroke="#b5683a"
          strokeWidth={2.2}
          fillOpacity={1}
          fill="url(#gradSubmitted)"
          animationDuration={650}
        />
        <Area
          type="monotone"
          dataKey="resolved"
          name="Resolved"
          stroke="#132638"
          strokeWidth={2.2}
          fillOpacity={1}
          fill="url(#gradResolved)"
          animationDuration={650}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function DepartmentWorkloadChart({
  data,
}: {
  data: { name: string; active: number; resolved: number }[]
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} barGap={6} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e7dfd3" vertical={false} />
        <XAxis dataKey="name" tick={{ fill: '#5b6776', fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: '#5b6776', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
        <Tooltip content={<EditorialTooltip />} cursor={{ fill: 'rgba(239, 232, 218, 0.45)' }} />
        <Bar
          dataKey="active"
          name="Active"
          fill="#b5683a"
          radius={[6, 6, 0, 0]}
          maxBarSize={20}
          animationDuration={600}
        />
        <Bar
          dataKey="resolved"
          name="Resolved"
          fill="#166c44"
          radius={[6, 6, 0, 0]}
          maxBarSize={20}
          animationDuration={600}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}
