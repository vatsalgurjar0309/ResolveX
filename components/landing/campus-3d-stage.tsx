'use client'

import { useEffect, useRef, useState } from 'react'
import { MapPin } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CampusMarker {
  id: string
  ticketId: string
  zone: string
  department: string
  issue: string
  owner: string
  eta: string
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM'
  positionClass: string
  depthFactor: number
}

const campusMarkers: CampusMarker[] = [
  {
    id: 'm1',
    ticketId: 'ELECTRICAL',
    zone: 'Hostel Block C',
    department: 'Electrical',
    issue: 'Switchboard & high-voltage fault dispatch',
    owner: 'Electrical Department',
    eta: '2h SLA Target',
    priority: 'CRITICAL',
    positionClass: 'top-[18%] right-[12%]',
    depthFactor: 0.9,
  },
  {
    id: 'm2',
    ticketId: 'NETWORK',
    zone: 'Central Library',
    department: 'IT Services',
    issue: 'Wi-Fi & classroom AV routing',
    owner: 'IT Services',
    eta: '4h SLA Target',
    priority: 'HIGH',
    positionClass: 'top-[44%] left-[10%]',
    depthFactor: 1.15,
  },
  {
    id: 'm3',
    ticketId: 'MAINTENANCE',
    zone: 'Science Block',
    department: 'Maintenance',
    issue: 'Plumbing & water quality monitoring',
    owner: 'Maintenance',
    eta: '4h SLA Target',
    priority: 'HIGH',
    positionClass: 'top-[54%] right-[16%]',
    depthFactor: 0.75,
  },
]

export function Campus3DStage() {
  const containerRef = useRef<HTMLDivElement>(null)
  const [tilt, setTilt] = useState({ rx: 2, ry: -3, px: 0, py: 0 })
  const [scrollOffset, setScrollOffset] = useState(0)
  const [activeMarkerId, setActiveMarkerId] = useState<string>('m1')

  const activeMarker = campusMarkers.find((m) => m.id === activeMarkerId) ?? campusMarkers[0]

  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = window.requestAnimationFrame(() => {
        setScrollOffset(Math.min(54, window.scrollY * 0.075))
        raf = 0
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (raf) window.cancelAnimationFrame(raf)
    }
  }, [])

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = containerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width - 0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5
    setTilt({
      rx: -ny * 7,
      ry: nx * 9,
      px: nx * 20,
      py: ny * 14,
    })
  }

  function handlePointerLeave() {
    setTilt({ rx: 2, ry: -3, px: 0, py: 0 })
  }

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative py-4"
      style={{ perspective: '1400px' }}
    >
      {/* Subtle architectural blueprint grid background layer */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-3 rounded-3xl opacity-40"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(19,38,56,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(19,38,56,0.06) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
          transform: `translate3d(${-tilt.px * 0.25}px, ${scrollOffset * 0.35 - tilt.py * 0.25}px, 0)`,
          transition: 'transform 250ms ease-out',
        }}
      />

      {/* Physical 3D Tilting Campus Assembly */}
      <div
        className="relative transition-transform duration-300 ease-out will-change-transform motion-reduce:transform-none"
        style={{
          transformStyle: 'preserve-3d',
          transform: `translate3d(0, ${scrollOffset * 0.3}px, 0) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        {/* Backplate Physical Layered Sheet 1 (Sandstone) */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 translate-x-4 translate-y-4 rounded-3xl border border-border bg-surface shadow-[0_18px_40px_-16px_rgba(19,38,56,0.16)]"
          style={{ transform: 'translateZ(-28px) translate(14px, 14px)' }}
        />

        {/* Backplate Physical Layered Sheet 2 (Warm Cream) */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 translate-x-2 translate-y-2 rounded-3xl border border-border bg-[#fbf8f2] shadow-[0_14px_30px_-14px_rgba(19,38,56,0.12)]"
          style={{ transform: 'translateZ(-14px) translate(7px, 7px)' }}
        />

        {/* Primary Campus Image Plate (Solid Matte Card) */}
        <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-2 shadow-[0_28px_65px_-20px_rgba(19,38,56,0.22)]">
          <div className="relative overflow-hidden rounded-[1.15rem]">
            <img
              src="/campus-hero.jpg"
              alt="Acropolis Institute of Technology architectural campus view"
              className="h-80 w-full object-cover object-center sm:h-[420px] lg:h-[470px]"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#132638]/28 via-transparent to-transparent"
            />
          </div>
        </div>

        {/* Floating Campus Markers (Solid Opaque Interactive Pins with Parallax) */}
        {campusMarkers.map((marker) => {
          const isSelected = marker.id === activeMarker.id
          return (
            <button
              key={marker.id}
              type="button"
              onMouseEnter={() => setActiveMarkerId(marker.id)}
              onClick={() => setActiveMarkerId(marker.id)}
              style={{
                transform: `translate3d(${tilt.px * marker.depthFactor}px, ${tilt.py * marker.depthFactor - scrollOffset * 0.2}px, ${isSelected ? 52 : 34}px)`,
                transition: 'transform 220ms ease-out',
              }}
              className={cn(
                'absolute z-20 hidden items-center gap-2 rounded-full border px-3.5 py-1.5 text-left text-xs font-semibold shadow-[0_12px_26px_-8px_rgba(19,38,56,0.28)] transition-colors sm:inline-flex',
                marker.positionClass,
                isSelected
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-foreground hover:border-copper',
              )}
            >
              <MapPin
                className={cn('size-3.5 shrink-0', isSelected ? 'text-[#d4895c]' : 'text-copper')}
                aria-hidden
              />
              <span>{marker.zone}</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.2 font-mono text-[10px]',
                  isSelected ? 'bg-[#b5683a] text-white' : 'bg-surface text-muted-foreground',
                )}
              >
                {marker.department}
              </span>
            </button>
          )
        })}

        {/* Foreground Elevated Ticket Card Plaque (Solid Opaque Layered Card — Zero Glassmorphism) */}
        <div
          className="relative mt-4 sm:absolute sm:right-auto sm:bottom-6 sm:left-6 sm:mt-0 sm:w-84"
          style={{
            transform: `translate3d(${tilt.px * 1.15}px, ${tilt.py * 1.05 - scrollOffset * 0.35}px, 64px)`,
            transition: 'transform 180ms ease-out',
          }}
        >
          {/* Offset physical sub-card */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-2xl border border-border bg-surface"
          />
          <div className="relative rounded-2xl border border-border bg-card p-4 shadow-[0_22px_48px_-14px_rgba(19,38,56,0.26)]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold text-copper">
                {activeMarker.ticketId} · {activeMarker.priority}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-0.5 text-[10px] font-semibold text-success">
                <span className="size-1.5 rounded-full bg-success" />
                {activeMarker.department}
              </span>
            </div>
            <p className="mt-1.5 text-sm font-semibold leading-snug text-foreground">
              {activeMarker.zone} · {activeMarker.issue}
            </p>
            <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2.5 text-[11px] text-muted-foreground">
              <span>Owner: {activeMarker.owner}</span>
              <span className="font-mono font-semibold text-foreground">{activeMarker.eta}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
