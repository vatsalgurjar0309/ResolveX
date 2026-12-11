'use client'

import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Loader2,
  Lock,
  MapPin,
  PhoneCall,
  RefreshCw,
  WifiOff,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  requestFreshBrowserLocation,
  verifyCampusLocationOnServer,
  type LocationCheckState,
} from '@/lib/campus-location'

export function EmergencySecurityNotice() {
  return (
    <div
      role="note"
      className="flex items-start gap-2.5 rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-4 py-3 text-xs leading-relaxed text-[#F87171]"
    >
      <PhoneCall className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>
        <p className="font-semibold">Immediate Danger? Contact Campus Security Directly</p>
        <p className="mt-0.5 text-[#F5F5ED]/85">
          If there is an active fire, injury, electrical hazard, or security threat, contact Campus Security Control Desk
          (Col. Harish Rathore · <span className="font-medium underline">cso@acropolis.in</span>) or dial emergency
          services (<span className="font-semibold">112</span>) immediately while submitting this report.
        </p>
      </div>
    </div>
  )
}

export function LocationPermissionHelp() {
  return (
    <div className="rounded-xl border border-[#303C32] bg-[#101713] px-4 py-3 text-xs leading-relaxed text-[#A3ACA5]">
      <p className="font-semibold text-[#F5F5ED]">How to re-enable location in browser settings:</p>
      <ul className="mt-1.5 list-disc space-y-1 pl-4">
        <li>
          <strong className="text-[#F5F5ED]">Chrome / Edge (Desktop):</strong> Click the lock or tune icon to the left of the address bar, set{' '}
          <strong className="text-[#F5F5ED]">Location</strong> to <strong className="text-[#F5F5ED]">Allow</strong>, then click Retry.
        </li>
        <li>
          <strong className="text-[#F5F5ED]">Safari / iOS:</strong> Open <strong className="text-[#F5F5ED]">Settings &rarr; Privacy &amp; Security &rarr; Location Services</strong>,
          allow Safari Websites, and allow location for this site.
        </li>
        <li>
          <strong className="text-[#F5F5ED]">Android Chrome:</strong> Tap the address bar lock icon &rarr; <strong className="text-[#F5F5ED]">Permissions &rarr; Location</strong>{' '}
          &rarr; <strong className="text-[#F5F5ED]">Allow</strong>, and ensure device GPS / Precise location is on.
        </li>
      </ul>
    </div>
  )
}

export function VerifyCampusLocation({
  actionLabel = 'complaint form',
  isEmergency = false,
  compact = false,
  onVerified,
  onCancel,
}: {
  actionLabel?: string
  isEmergency?: boolean
  compact?: boolean
  onVerified: () => void
  onCancel?: () => void
}) {
  const [state, setState] = useState<LocationCheckState>('idle')
  const [message, setMessage] = useState<string | null>(null)
  const inFlightRef = useRef(false)

  async function handleCheckLocation() {
    if (inFlightRef.current) return
    inFlightRef.current = true
    setState('checking')
    setMessage(null)

    try {
      const browserRes = await requestFreshBrowserLocation()
      if (!browserRes.ok) {
        setState(browserRes.state)
        setMessage(browserRes.error)
        return
      }

      const serverRes = await verifyCampusLocationOnServer(browserRes.sample)
      if (!serverRes.ok) {
        setState(serverRes.state)
        setMessage(serverRes.error)
        return
      }

      setState('on_campus')
      setMessage(null)
      onVerified()
    } finally {
      inFlightRef.current = false
    }
  }

  const isChecking = state === 'checking'
  const isVerified = state === 'on_campus'
  const showPermissionHelp = state === 'permission_blocked'
  const hasError = state !== 'idle' && state !== 'checking' && state !== 'on_campus'

  const stateTitle: Record<LocationCheckState, string> = {
    idle: 'Campus location check required',
    checking: 'Checking your campus location…',
    on_campus: 'You are on campus',
    outside_campus: 'Outside campus boundary',
    low_accuracy: 'Location accuracy too low',
    boundary_overlap: 'Location overlaps campus boundary',
    permission_blocked: 'Location permission blocked',
    timeout: 'Location check timed out',
    unsupported: 'Browser location unsupported',
    insecure: 'Secure connection required',
    service_error: 'Location verification unavailable',
  }

  return (
    <div className={cn('flex flex-col gap-4', compact ? 'rounded-2xl border border-[#303C32] bg-[#19211C] p-5' : '')}>
      {isEmergency && <EmergencySecurityNotice />}

      <div className="flex items-start gap-3 rounded-xl border border-[#303C32] bg-[#101713] px-4 py-3.5">
        <div
          className={cn(
            'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl',
            isVerified
              ? 'bg-[#65D98B]/15 text-[#65D98B]'
              : hasError
                ? 'bg-[#F87171]/15 text-[#F87171]'
                : 'bg-[#D5F64A]/15 text-[#D5F64A]',
          )}
        >
          {isChecking ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : isVerified ? (
            <CheckCircle2 className="size-4" aria-hidden />
          ) : state === 'permission_blocked' || state === 'insecure' ? (
            <Lock className="size-4" aria-hidden />
          ) : state === 'timeout' || state === 'unsupported' ? (
            <WifiOff className="size-4" aria-hidden />
          ) : state === 'low_accuracy' || state === 'boundary_overlap' ? (
            <Compass className="size-4" aria-hidden />
          ) : (
            <MapPin className="size-4" aria-hidden />
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="text-sm font-semibold text-[#F5F5ED]">{stateTitle[state]}</p>
          <p className="text-xs leading-relaxed text-[#A3ACA5]">
            Allow location access to check that you&apos;re on campus. We only use it during this submission.
          </p>
          <p className="text-[11px] text-[#A3ACA5]/80">
            Your GPS coordinates stay private in memory for verification and are never stored or shared in your {actionLabel}.
          </p>
        </div>
      </div>

      {hasError && message && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-4 py-3 text-xs leading-relaxed text-[#F87171]"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{message}</span>
        </div>
      )}

      {showPermissionHelp && <LocationPermissionHelp />}

      {(state === 'low_accuracy' || state === 'boundary_overlap' || state === 'timeout') && (
        <p className="rounded-xl border border-[#303C32] bg-[#101713] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#F5F5ED]/90">
          Tip: Enable Precise / High Accuracy location on your device, step near a window or outdoors if indoors, and retry.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
        {onCancel ? (
          <button
            type="button"
            disabled={isChecking}
            onClick={onCancel}
            className="h-10 rounded-xl border border-[#303C32] bg-[#111714] px-4 text-xs font-semibold text-[#F5F5ED] transition-colors hover:border-[#D5F64A]/40 disabled:opacity-60"
          >
            Cancel
          </button>
        ) : (
          <span />
        )}

        <button
          type="button"
          disabled={isChecking || isVerified}
          onClick={() => void handleCheckLocation()}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#D5F64A] px-5 text-xs font-bold text-[#111714] transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {isChecking ? (
            <>
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
              Checking location…
            </>
          ) : hasError ? (
            <>
              <RefreshCw className="size-3.5" aria-hidden />
              Retry location check
            </>
          ) : (
            <>
              <MapPin className="size-3.5" aria-hidden />
              Use my current location
            </>
          )}
        </button>
      </div>
    </div>
  )
}

export function VerifyCampusLocationDialog({
  open,
  targetLabel = 'complaint form',
  isEmergency = false,
  onVerified,
  onClose,
}: {
  open: boolean
  targetLabel?: string
  isEmergency?: boolean
  onVerified: () => void
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dlg = dialogRef.current
    if (!dlg) return
    if (open && !dlg.open) dlg.showModal()
    if (!open && dlg.open) dlg.close()
  }, [open])

  if (!open) return null

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      aria-labelledby="verify-campus-location-title"
      className="m-auto w-[calc(100%-1.5rem)] max-w-lg rounded-2xl border border-[#303C32] bg-[#19211C] p-0 font-[family-name:var(--font-geist-sans)] text-[#F5F5ED] shadow-2xl backdrop:bg-black/70"
    >
      <div
        className={cn(
          'flex items-start justify-between gap-4 border-b border-[#303C32] px-6 py-5',
          isEmergency ? 'bg-[#F87171]/10' : 'bg-[#0A100D]',
        )}
      >
        <div className="flex flex-col gap-1">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider uppercase',
              isEmergency ? 'text-[#F87171]' : 'text-[#D5F64A]',
            )}
          >
            <MapPin className="size-3.5" aria-hidden />
            Verify Campus Location
          </span>
          <h2 id="verify-campus-location-title" className="text-xl font-bold tracking-tight text-[#F5F5ED] sm:text-2xl">
            {isEmergency ? 'Emergency Report · Campus Check' : `Before Opening ${targetLabel}`}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-[#A3ACA5] transition-colors hover:bg-[#19211C] hover:text-[#F5F5ED]"
        >
          <X className="size-4" aria-hidden />
          <span className="sr-only">Close</span>
        </button>
      </div>

      <div className="p-6">
        <VerifyCampusLocation
          actionLabel={targetLabel.toLowerCase()}
          isEmergency={isEmergency}
          onVerified={onVerified}
          onCancel={onClose}
        />
      </div>
    </dialog>
  )
}
