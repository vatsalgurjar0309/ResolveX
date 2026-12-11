'use client'

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

function DarkChartTooltip({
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
    <div className="rounded-xl border border-[#303C32] bg-[#19211C] px-3.5 py-2.5 text-xs shadow-2xl">
      <p className="font-semibold text-[#F5F5ED]">{label}</p>
      <div className="mt-1.5 flex flex-col gap-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[#A3ACA5]">
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: entry.color || '#D5F64A' }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-[#F5F5ED] tabular-nums">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function VolumeChart({
  data,
  variant = 'area',
  primaryKey = 'submitted',
  primaryLabel = 'Submitted',
  secondaryKey = 'resolved',
  secondaryLabel = 'Resolved',
}: {
  data: Array<Record<string, string | number>>
  variant?: 'area' | 'bar'
  primaryKey?: string
  primaryLabel?: string
  secondaryKey?: string
  secondaryLabel?: string
}) {
  if (variant === 'bar') {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={6} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#303C32" strokeOpacity={0.55} vertical={false} />
          <XAxis dataKey="period" tick={{ fill: '#A3ACA5', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: '#A3ACA5', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip content={<DarkChartTooltip />} cursor={{ fill: 'rgba(213, 246, 74, 0.08)' }} />
          <Legend wrapperStyle={{ fontSize: 11, color: '#A3ACA5' }} />
          <Bar
            dataKey={primaryKey}
            name={primaryLabel}
            fill="#D5F64A"
            radius={[5, 5, 0, 0]}
            maxBarSize={18}
            animationDuration={280}
          />
          <Bar
            dataKey={secondaryKey}
            name={secondaryLabel}
            fill="#65D98B"
            radius={[5, 5, 0, 0]}
            maxBarSize={18}
            animationDuration={280}
          />
        </BarChart>
      </ResponsiveContainer>
    )
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
        <defs>
          <linearGradient id="gradLimePrimary" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#D5F64A" stopOpacity={0.28} />
            <stop offset="95%" stopColor="#D5F64A" stopOpacity={0.0} />
          </linearGradient>
          <linearGradient id="gradMintSecondary" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#65D98B" stopOpacity={0.2} />
            <stop offset="95%" stopColor="#65D98B" stopOpacity={0.0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#303C32" strokeOpacity={0.55} vertical={false} />
        <XAxis dataKey="period" tick={{ fill: '#A3ACA5', fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: '#A3ACA5', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
        <Tooltip content={<DarkChartTooltip />} />
        <Legend wrapperStyle={{ fontSize: 11, color: '#A3ACA5' }} />
        <Area
          type="monotone"
          dataKey={primaryKey}
          name={primaryLabel}
          stroke="#D5F64A"
          strokeWidth={2.2}
          dot={{ r: 3, fill: '#D5F64A', strokeWidth: 0 }}
          activeDot={{ r: 5, fill: '#D5F64A' }}
          fillOpacity={1}
          fill="url(#gradLimePrimary)"
          animationDuration={300}
        />
        <Area
          type="monotone"
          dataKey={secondaryKey}
          name={secondaryLabel}
          stroke="#65D98B"
          strokeWidth={1.8}
          dot={{ r: 2.5, fill: '#65D98B', strokeWidth: 0 }}
          fillOpacity={1}
          fill="url(#gradMintSecondary)"
          animationDuration={300}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function DepartmentWorkloadChart({
  data,
  onSelectDepartment,
}: {
  data: { name: string; active: number; resolved: number }[]
  onSelectDepartment?: (dept: string) => void
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 16, left: 6, bottom: 0 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#303C32" strokeOpacity={0.45} horizontal={false} />
        <XAxis type="number" tick={{ fill: '#A3ACA5', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
        <YAxis
          type="category"
          dataKey="name"
          width={98}
          tick={{ fill: '#F5F5ED', fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip content={<DarkChartTooltip />} cursor={{ fill: 'rgba(213, 246, 74, 0.06)' }} />
        <Bar
          dataKey="active"
          name="Open tickets"
          fill="#D5F64A"
          radius={[0, 5, 5, 0]}
          barSize={14}
          animationDuration={280}
          className={onSelectDepartment ? 'cursor-pointer' : undefined}
          onClick={(entry) => {
            if (onSelectDepartment && entry?.name) {
              onSelectDepartment(String(entry.name))
            }
          }}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}
