import nodemailer, { type Transporter } from 'nodemailer'
import { getResolvexLogoPng } from '@/lib/email/logo-png'
import type { Priority, Status } from '@/lib/types'

export type EmailEventType =
  | 'complaint_created'
  | 'complaint_assigned'
  | 'status_updated'
  | 'complaint_resolved'
  | 'complaint_escalated'

export interface EmailDispatchResult {
  event: EmailEventType
  sent: boolean
  skipped?: boolean
  reason?: string
  to: string[]
  subject: string
  messageId?: string
  accepted?: string[]
  rejected?: string[]
  error?: string
}

interface SmtpSettings {
  email: string
  password: string
  host?: string
  port?: number
}

const LOGO_CID = 'resolvex-logo@resolvex.in'
const TAGLINE = 'Every Campus Issue. Tracked. Owned. Resolved.'

function getSmtpSettings(): SmtpSettings | null {
  const email = process.env.SMTP_EMAIL?.trim() || ''
  const password = process.env.SMTP_APP_PASSWORD?.trim() || ''
  const host = process.env.SMTP_HOST?.trim() || ''
  const portRaw = process.env.SMTP_PORT?.trim() || ''

  // Allow explicit SMTP_HOST (e.g., local test harness) OR standard Gmail SMTP_EMAIL + SMTP_APP_PASSWORD
  if (!email || (!password && !host)) {
    return null
  }

  const parsedPort = portRaw ? Number(portRaw) : undefined
  return {
    email,
    password,
    host: host || undefined,
    port: parsedPort && Number.isFinite(parsedPort) ? parsedPort : undefined,
  }
}

export function getEmailConfigStatus() {
  const email = process.env.SMTP_EMAIL?.trim() || ''
  const password = process.env.SMTP_APP_PASSWORD?.trim() || ''
  const host = process.env.SMTP_HOST?.trim() || ''
  return {
    configured: Boolean(email && (password || host)),
    hasEmail: Boolean(email),
    hasAppPassword: Boolean(password),
    hasCustomHost: Boolean(host),
    senderEmail: email ? email.replace(/(.{2}).+(@.+)/, '$1***$2') : null,
  }
}

export function getAppBaseUrl(): string {
  const candidate =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL.trim()}` : '') ||
    'http://localhost:3000'
  return candidate.replace(/\/+$/, '')
}

let cachedTransporter: { key: string; instance: Transporter } | null = null

function createMailTransporter(settings: SmtpSettings): Transporter {
  const cacheKey = `${settings.email}|${settings.host || 'gmail'}|${settings.port || 465}|${settings.password.length}`
  if (cachedTransporter?.key === cacheKey) {
    return cachedTransporter.instance
  }

  const instance = settings.host
    ? nodemailer.createTransport({
        host: settings.host,
        port: settings.port ?? 587,
        secure: (settings.port ?? 587) === 465,
        auth: settings.password ? { user: settings.email, pass: settings.password } : undefined,
        tls: { rejectUnauthorized: false },
      })
    : nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: {
          user: settings.email,
          pass: settings.password,
        },
      })

  cachedTransporter = { key: cacheKey, instance }
  return instance
}

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function normalizeRecipients(recipients: Array<string | null | undefined>): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of recipients) {
    const email = (raw ?? '').trim()
    if (!email || !email.includes('@')) continue
    const lower = email.toLowerCase()
    if (!seen.has(lower)) {
      seen.add(lower)
      out.push(email)
    }
  }
  return out
}

const PRIORITY_STYLE: Record<Priority, { label: string; bg: string; color: string; border: string }> = {
  critical: { label: 'Critical Priority', bg: '#fef2f2', color: '#991b1b', border: '#fecaca' },
  high: { label: 'High Priority', bg: '#fffbeb', color: '#b45309', border: '#fde68a' },
  medium: { label: 'Medium Priority', bg: '#f1f5f9', color: '#334155', border: '#cbd5e1' },
  low: { label: 'Low Priority', bg: '#f8fafc', color: '#475569', border: '#e2e8f0' },
}

const STATUS_STYLE: Record<string, { label: string; bg: string; color: string; border: string }> = {
  submitted: { label: 'Submitted', bg: '#f1f5f9', color: '#1e293b', border: '#cbd5e1' },
  under_review: { label: 'Under Review', bg: '#fff7ed', color: '#9a3412', border: '#fed7aa' },
  assigned: { label: 'Assigned', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
  in_progress: { label: 'In Progress', bg: '#fef3c7', color: '#92400e', border: '#fcd34d' },
  resolved: { label: 'Resolved', bg: '#ecfdf5', color: '#065f46', border: '#a7f3d0' },
  escalated: { label: 'Escalated', bg: '#fff1f2', color: '#9f1239', border: '#fecdd3' },
}

function badgeHtml(text: string, bg: string, color: string, border: string): string {
  return `<span style="display:inline-block;padding:5px 12px;border-radius:999px;font-size:12px;font-weight:600;line-height:1.2;background-color:${bg};color:${color};border:1px solid ${border};margin-right:8px;margin-bottom:6px;">${escapeHtml(text)}</span>`
}

interface ShellOptions {
  preheader: string
  eyebrow: string
  headline: string
  intro: string
  badgesHtml: string
  rows: Array<{ label: string; value: string; strong?: boolean }>
  callout?: { title: string; body: string; tone?: 'neutral' | 'alert' | 'success' }
  ctaLabel: string
  ctaUrl: string
  footerNote?: string
}

function renderResolvexEmailHtml(opts: ShellOptions): string {
  const calloutPalette =
    opts.callout?.tone === 'alert'
      ? { bg: '#fff5f5', border: '#fecaca', title: '#991b1b', body: '#7f1d1d' }
      : opts.callout?.tone === 'success'
        ? { bg: '#f0fdf4', border: '#bbf7d0', title: '#166534', body: '#14532d' }
        : { bg: '#f9f6f0', border: '#e5ddd0', title: '#132638', body: '#475569' }

  const rowsHtml = opts.rows
    .filter((r) => r.value && r.value.trim().length > 0)
    .map(
      (r, idx, arr) => `
      <tr>
        <td style="padding:11px 0;vertical-align:top;width:38%;font-size:13px;color:#5b6572;font-weight:500;${idx < arr.length - 1 ? 'border-bottom:1px solid #efe9de;' : ''}">${escapeHtml(r.label)}</td>
        <td style="padding:11px 0;vertical-align:top;width:62%;font-size:13.5px;color:#132638;font-weight:${r.strong ? '700' : '600'};${idx < arr.length - 1 ? 'border-bottom:1px solid #efe9de;' : ''}">${escapeHtml(r.value)}</td>
      </tr>`,
    )
    .join('')

  const calloutHtml = opts.callout
    ? `
      <div style="margin:22px 0 0 0;padding:16px 18px;border-radius:12px;background-color:${calloutPalette.bg};border:1px solid ${calloutPalette.border};">
        <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${calloutPalette.title};margin-bottom:6px;">${escapeHtml(opts.callout.title)}</div>
        <div style="font-size:14px;line-height:1.55;color:${calloutPalette.body};white-space:pre-line;">${escapeHtml(opts.callout.body)}</div>
      </div>`
    : ''

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>ResolveX Notification</title>
</head>
<body style="margin:0;padding:0;background-color:#f4efe6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#132638;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(opts.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4efe6;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background-color:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e5ddd0;box-shadow:0 10px 30px rgba(19,38,56,0.06);">
          <!-- ResolveX Editorial Navy Brand Header -->
          <tr>
            <td style="background-color:#132638;padding:24px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <table role="presentation" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="vertical-align:middle;padding-right:14px;">
                          <img src="cid:${LOGO_CID}" alt="ResolveX Logo" width="42" height="42" style="display:block;border-radius:10px;border:1px solid rgba(255,255,255,0.16);" />
                        </td>
                        <td style="vertical-align:middle;">
                          <div style="font-family:Georgia,'Times New Roman',serif;font-size:21px;font-weight:700;letter-spacing:-0.01em;color:#f7f3eb;line-height:1.15;">
                            Resolve<span style="color:#d4895c;">X</span>
                          </div>
                          <div style="margin-top:4px;font-size:11.5px;color:#cbd5e1;letter-spacing:0.02em;">
                            ${escapeHtml(TAGLINE)}
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:32px;">
              <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#b5683a;margin-bottom:8px;">
                ${escapeHtml(opts.eyebrow)}
              </div>
              <h1 style="margin:0 0 12px 0;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.25;font-weight:700;color:#132638;">
                ${escapeHtml(opts.headline)}
              </h1>
              <p style="margin:0 0 18px 0;font-size:14.5px;line-height:1.6;color:#475569;">
                ${escapeHtml(opts.intro)}
              </p>

              <!-- Status & Priority Badges -->
              <div style="margin:0 0 22px 0;">
                ${opts.badgesHtml}
              </div>

              <!-- Structured Complaint Table -->
              <div style="background-color:#fcfaf6;border:1px solid #ece5d8;border-radius:14px;padding:8px 20px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  ${rowsHtml}
                </table>
              </div>

              ${calloutHtml}

              <!-- CTA Button -->
              <div style="margin:28px 0 10px 0;">
                <a href="${escapeHtml(opts.ctaUrl)}" target="_blank" style="display:inline-block;background-color:#132638;color:#f7f3eb;text-decoration:none;font-size:14px;font-weight:600;padding:13px 24px;border-radius:12px;">
                  ${escapeHtml(opts.ctaLabel)} &rarr;
                </a>
              </div>
              <div style="font-size:12px;color:#64748b;line-height:1.5;word-break:break-all;">
                Direct portal link: <a href="${escapeHtml(opts.ctaUrl)}" style="color:#b5683a;text-decoration:underline;">${escapeHtml(opts.ctaUrl)}</a>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#faf7f1;border-top:1px solid #ece5d8;padding:18px 32px;">
              <div style="font-size:12px;font-weight:600;color:#132638;">ResolveX Campus Accountability &amp; Intelligence System</div>
              <div style="margin-top:4px;font-size:11.5px;color:#64748b;line-height:1.5;">
                ${escapeHtml(opts.footerNote || TAGLINE)}
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

async function deliverEmail(params: {
  event: EmailEventType
  recipients: Array<string | null | undefined>
  subject: string
  html: string
  text: string
}): Promise<EmailDispatchResult> {
  const to = normalizeRecipients(params.recipients)
  if (to.length === 0) {
    const res: EmailDispatchResult = {
      event: params.event,
      sent: false,
      skipped: true,
      reason: 'No valid recipient email found in Supabase records.',
      to: [],
      subject: params.subject,
    }
    console.warn(`[ResolveX Mailer] Skipped (${params.event}): ${res.reason}`)
    return res
  }

  const smtp = getSmtpSettings()
  if (!smtp) {
    const res: EmailDispatchResult = {
      event: params.event,
      sent: false,
      skipped: true,
      reason: 'SMTP_EMAIL or SMTP_APP_PASSWORD not configured in .env.local.',
      to,
      subject: params.subject,
    }
    console.warn(`[ResolveX Mailer] Skipped (${params.event}) to ${to.join(', ')}: ${res.reason}`)
    return res
  }

  try {
    const transporter = createMailTransporter(smtp)
    const info = await transporter.sendMail({
      from: `"ResolveX Campus Support" <${smtp.email}>`,
      to: to.join(', '),
      subject: params.subject,
      text: params.text,
      html: params.html,
      attachments: [
        {
          filename: 'resolvex-logo.png',
          content: getResolvexLogoPng(),
          cid: LOGO_CID,
          contentType: 'image/png',
          contentDisposition: 'inline',
        },
      ],
    })

    const accepted = Array.isArray(info.accepted) ? info.accepted.map(String) : []
    const rejected = Array.isArray(info.rejected) ? info.rejected.map(String) : []
    if (accepted.length === 0) {
      const rejectMsg = rejected.length > 0 ? `SMTP server rejected recipient(s): ${rejected.join(', ')}` : 'SMTP server did not accept any recipients.'
      console.error(`[ResolveX Mailer] Failed (${params.event}) -> ${to.join(', ')}: ${rejectMsg}`)
      return {
        event: params.event,
        sent: false,
        to,
        subject: params.subject,
        accepted,
        rejected,
        error: rejectMsg,
      }
    }

    console.info(
      `[ResolveX Mailer] Accepted by SMTP (${params.event}) -> ${accepted.join(', ')} | subject="${params.subject}" | messageId=${info.messageId}`,
    )

    return {
      event: params.event,
      sent: true,
      to,
      subject: params.subject,
      messageId: info.messageId,
      accepted,
      rejected,
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown SMTP error'
    console.error(`[ResolveX Mailer] Failed (${params.event}) -> ${to.join(', ')}: ${message}`)
    return {
      event: params.event,
      sent: false,
      to,
      subject: params.subject,
      error: message,
    }
  }
}

export async function sendComplaintCreatedEmail(input: {
  studentEmail: string
  studentName: string
  complaintId: string
  title: string
  category: string
  priority: Priority
  department: string
  eta: string
  location: string
  ownerName: string
}): Promise<EmailDispatchResult> {
  const prio = PRIORITY_STYLE[input.priority] ?? PRIORITY_STYLE.medium
  const registeredBadge = STATUS_STYLE.assigned
  const appUrl = getAppBaseUrl()
  const portalUrl = `${appUrl}/student?ticket=${encodeURIComponent(input.complaintId)}`
  const subject = 'Complaint Registered - ResolveX'

  const html = renderResolvexEmailHtml({
    preheader: `${input.complaintId} (${input.category}) routed to ${input.department}. ETA: ${input.eta}.`,
    eyebrow: 'Complaint Registration Confirmation',
    headline: 'Your campus complaint is registered and tracked',
    intro: `Hello ${input.studentName}, ResolveX has logged your issue, analyzed its priority, and routed it directly to ${input.department}.`,
    badgesHtml:
      badgeHtml(registeredBadge.label, registeredBadge.bg, registeredBadge.color, registeredBadge.border) +
      badgeHtml(prio.label, prio.bg, prio.color, prio.border),
    rows: [
      { label: 'Complaint ID', value: input.complaintId, strong: true },
      { label: 'Issue Title', value: input.title },
      { label: 'Category', value: input.category },
      { label: 'Priority', value: prio.label, strong: true },
      { label: 'Department', value: input.department },
      { label: 'Assigned Owner', value: input.ownerName },
      { label: 'Estimated Resolution (ETA)', value: input.eta, strong: true },
      { label: 'Campus Location', value: input.location },
    ],
    callout: {
      title: 'Accountability Guarantee',
      body: `Automated escalation rules are active on ${input.complaintId}. You will receive updates as soon as staff inspect or resolve your issue.`,
      tone: 'neutral',
    },
    ctaLabel: 'Track Complaint in Student Portal',
    ctaUrl: portalUrl,
  })

  const text = [
    `ResolveX — ${TAGLINE}`,
    '',
    `Complaint Registered: ${input.complaintId}`,
    `Title: ${input.title}`,
    `Category: ${input.category}`,
    `Priority: ${input.priority.toUpperCase()}`,
    `Department: ${input.department}`,
    `Assigned Owner: ${input.ownerName}`,
    `Estimated Resolution (ETA): ${input.eta}`,
    `Location: ${input.location}`,
    '',
    `Track live status: ${portalUrl}`,
  ].join('\n')

  return deliverEmail({
    event: 'complaint_created',
    recipients: [input.studentEmail],
    subject,
    html,
    text,
  })
}

export async function sendComplaintAssignedEmail(input: {
  staffEmail: string
  staffName: string
  complaintId: string
  title: string
  description: string
  category: string
  priority: Priority
  department: string
  location: string
  eta: string
  studentName: string
  studentRollNo: string
  studentEmail?: string | null
}): Promise<EmailDispatchResult> {
  const prio = PRIORITY_STYLE[input.priority] ?? PRIORITY_STYLE.medium
  const assignedBadge = STATUS_STYLE.assigned
  const appUrl = getAppBaseUrl()
  const staffUrl = `${appUrl}/staff?ticket=${encodeURIComponent(input.complaintId)}`
  const cleanTitle = input.title.trim().replace(/\s+/g, ' ')
  const subjectTitle = cleanTitle.length > 72 ? `${cleanTitle.slice(0, 69)}...` : cleanTitle
  const subject = `New complaint assigned · ${input.complaintId} · ${subjectTitle}`

  const html = renderResolvexEmailHtml({
    preheader: `${input.complaintId} (${input.priority.toUpperCase()}) at ${input.location} assigned to ${input.staffName}.`,
    eyebrow: 'Department Dispatch Alert',
    headline: `New issue assigned to ${input.staffName}`,
    intro: `A campus complaint has been assigned to you under ${input.department}. Open the authenticated staff dashboard to inspect any photo evidence, student details, and update ticket progress.`,
    badgesHtml:
      badgeHtml(assignedBadge.label, assignedBadge.bg, assignedBadge.color, assignedBadge.border) +
      badgeHtml(prio.label, prio.bg, prio.color, prio.border),
    rows: [
      { label: 'Ticket ID', value: input.complaintId, strong: true },
      { label: 'Issue Title', value: input.title, strong: true },
      { label: 'Campus Location', value: input.location, strong: true },
      { label: 'Priority', value: prio.label, strong: true },
      { label: 'Department', value: input.department },
      { label: 'Category', value: input.category },
      { label: 'Target SLA', value: input.eta },
    ],
    callout: {
      title: 'Issue Summary',
      body: input.description || input.title,
      tone: input.priority === 'critical' ? 'alert' : 'neutral',
    },
    ctaLabel: 'Open staff dashboard',
    ctaUrl: staffUrl,
    footerNote: 'Photo evidence and sensitive student details are kept inside the authenticated staff dashboard.',
  })

  const text = [
    `ResolveX — ${TAGLINE}`,
    '',
    `New complaint assigned: ${input.complaintId}`,
    `Ticket ID: ${input.complaintId}`,
    `Issue Title: ${input.title}`,
    `Campus Location: ${input.location}`,
    `Priority: ${input.priority.toUpperCase()}`,
    `Department: ${input.department}`,
    `Category: ${input.category}`,
    `Target SLA: ${input.eta}`,
    `Summary: ${input.description || input.title}`,
    '',
    `Open staff dashboard: ${staffUrl}`,
    '(Photo evidence and student details are available inside the authenticated staff dashboard.)',
  ].join('\n')

  return deliverEmail({
    event: 'complaint_assigned',
    recipients: [input.staffEmail],
    subject,
    html,
    text,
  })
}

export async function sendStatusUpdatedEmail(input: {
  studentEmail: string
  studentName: string
  complaintId: string
  title: string
  status: Status
  priority: Priority
  department: string
  ownerName: string
  updatedBy: string
  note?: string
}): Promise<EmailDispatchResult> {
  const st = STATUS_STYLE[input.status] ?? STATUS_STYLE.in_progress
  const prio = PRIORITY_STYLE[input.priority] ?? PRIORITY_STYLE.medium
  const appUrl = getAppBaseUrl()
  const portalUrl = `${appUrl}/student?ticket=${encodeURIComponent(input.complaintId)}`
  const subject = `Complaint Status Updated (${st.label}) - ${input.complaintId}`

  const html = renderResolvexEmailHtml({
    preheader: `${input.complaintId} moved to ${st.label} by ${input.updatedBy}.`,
    eyebrow: 'Live Status Update',
    headline: `Your ticket is now ${st.label}`,
    intro: `Hello ${input.studentName}, there is a new operational update on your complaint ${input.complaintId}.`,
    badgesHtml:
      badgeHtml(st.label, st.bg, st.color, st.border) +
      badgeHtml(prio.label, prio.bg, prio.color, prio.border),
    rows: [
      { label: 'Complaint ID', value: input.complaintId, strong: true },
      { label: 'Issue Title', value: input.title },
      { label: 'New Status', value: st.label, strong: true },
      { label: 'Department', value: input.department },
      { label: 'Assigned Owner', value: input.ownerName },
      { label: 'Updated By', value: input.updatedBy },
    ],
    callout: input.note?.trim()
      ? {
          title: 'Staff Progress Remark',
          body: input.note.trim(),
          tone: 'neutral',
        }
      : undefined,
    ctaLabel: 'View Live Progress Timeline',
    ctaUrl: portalUrl,
  })

  const text = [
    `ResolveX — ${TAGLINE}`,
    '',
    `Complaint Status Updated: ${input.complaintId}`,
    `New Status: ${st.label}`,
    `Title: ${input.title}`,
    `Department: ${input.department}`,
    `Assigned Owner: ${input.ownerName}`,
    `Updated By: ${input.updatedBy}`,
    ...(input.note?.trim() ? [`Note: ${input.note.trim()}`] : []),
    '',
    `Track live status: ${portalUrl}`,
  ].join('\n')

  return deliverEmail({
    event: 'status_updated',
    recipients: [input.studentEmail],
    subject,
    html,
    text,
  })
}

export async function sendComplaintResolvedEmail(input: {
  studentEmail: string
  studentName: string
  complaintId: string
  title: string
  priority: Priority
  department: string
  resolvedBy: string
  resolutionSummary: string
}): Promise<EmailDispatchResult> {
  const st = STATUS_STYLE.resolved
  const prio = PRIORITY_STYLE[input.priority] ?? PRIORITY_STYLE.medium
  const appUrl = getAppBaseUrl()
  const reviewUrl = `${appUrl}/student?ticket=${encodeURIComponent(input.complaintId)}#feedback`
  const subject = `Your complaint ${input.complaintId} was marked resolved`

  const html = renderResolvexEmailHtml({
    preheader: `${input.complaintId} was marked resolved. Please confirm the fix or reopen the ticket if the problem continues.`,
    eyebrow: 'Resolution & Verification Required',
    headline: `Your complaint ${input.complaintId} was marked resolved`,
    intro: `Hello ${input.studentName}, staff marked your issue as resolved. Please confirm the fix or reopen the ticket if the problem continues.`,
    badgesHtml:
      badgeHtml(st.label, st.bg, st.color, st.border) +
      badgeHtml('Awaiting Student Confirmation', '#eff6ff', '#1e40af', '#bfdbfe') +
      badgeHtml(prio.label, prio.bg, prio.color, prio.border),
    rows: [
      { label: 'Complaint ID', value: input.complaintId, strong: true },
      { label: 'Issue Title', value: input.title, strong: true },
      { label: 'Department', value: input.department },
      { label: 'Resolved By', value: input.resolvedBy },
      { label: 'Current Status', value: 'Resolved · Pending Student Confirmation', strong: true },
    ],
    callout: input.resolutionSummary?.trim()
      ? {
          title: 'Resolution Note',
          body: input.resolutionSummary.trim(),
          tone: 'success',
        }
      : undefined,
    ctaLabel: 'Review resolution',
    ctaUrl: reviewUrl,
    footerNote: `If the issue still continues, you can reopen ${input.complaintId} from your signed-in student portal.`,
  })

  const text = [
    `ResolveX — ${TAGLINE}`,
    '',
    `Your complaint ${input.complaintId} was marked resolved`,
    `Title: ${input.title}`,
    `Department: ${input.department}`,
    `Resolved By: ${input.resolvedBy}`,
    ...(input.resolutionSummary?.trim() ? ['', `Resolution Note:`, input.resolutionSummary.trim()] : []),
    '',
    'Staff marked your issue as resolved. Please confirm the fix or reopen the ticket if the problem continues.',
    '',
    `Review resolution: ${reviewUrl}`,
  ].join('\n')

  return deliverEmail({
    event: 'complaint_resolved',
    recipients: [input.studentEmail],
    subject,
    html,
    text,
  })
}

export async function sendComplaintEscalatedEmail(input: {
  recipientEmails: string[]
  complaintId: string
  title: string
  priority: Priority
  department: string
  location: string
  tier: 1 | 2 | 3
  escalatedTo: string
  reason: string
  hoursElapsed: number
  currentOwner: string
  studentName: string
  studentRollNo: string
}): Promise<EmailDispatchResult> {
  const escBadge = STATUS_STYLE.escalated
  const prio = PRIORITY_STYLE[input.priority] ?? PRIORITY_STYLE.high
  const appUrl = getAppBaseUrl()
  const adminUrl = `${appUrl}/admin`
  const subject = `Complaint Escalated - Tier ${input.tier} (${input.escalatedTo}) - ${input.complaintId}`

  const html = renderResolvexEmailHtml({
    preheader: `Tier ${input.tier} SLA Escalation (${input.hoursElapsed}h elapsed) for ${input.complaintId} routed to ${input.escalatedTo}.`,
    eyebrow: `SLA Escalation · Tier ${input.tier} (${input.tier * 24}h Policy)`,
    headline: `Complaint ${input.complaintId} requires leadership oversight`,
    intro: `An automated accountability escalation has been triggered for ${input.department}. Please intervene with the assigned team or reassign ownership.`,
    badgesHtml:
      badgeHtml(`Tier ${input.tier} · Escalated`, escBadge.bg, escBadge.color, escBadge.border) +
      badgeHtml(prio.label, prio.bg, prio.color, prio.border),
    rows: [
      { label: 'Complaint ID', value: input.complaintId, strong: true },
      { label: 'Issue Title', value: input.title, strong: true },
      { label: 'Escalated Authority', value: input.escalatedTo, strong: true },
      { label: 'Department', value: input.department },
      { label: 'Current Owner', value: input.currentOwner },
      { label: 'Hours Elapsed', value: `${input.hoursElapsed} hours` },
      { label: 'Location', value: input.location },
      { label: 'Reported By', value: `${input.studentName} (${input.studentRollNo})` },
    ],
    callout: {
      title: 'Escalation Trigger Reason',
      body: input.reason,
      tone: 'alert',
    },
    ctaLabel: 'Inspect Escalation in Admin Command Center',
    ctaUrl: adminUrl,
  })

  const text = [
    `ResolveX — ${TAGLINE}`,
    '',
    `Complaint Escalated (Tier ${input.tier} -> ${input.escalatedTo}): ${input.complaintId}`,
    `Title: ${input.title}`,
    `Department: ${input.department}`,
    `Priority: ${input.priority.toUpperCase()}`,
    `Current Owner: ${input.currentOwner}`,
    `Hours Elapsed: ${input.hoursElapsed}h`,
    `Location: ${input.location}`,
    `Reported By: ${input.studentName} (${input.studentRollNo})`,
    `Reason: ${input.reason}`,
    '',
    `Review in Admin Dashboard: ${adminUrl}`,
  ].join('\n')

  return deliverEmail({
    event: 'complaint_escalated',
    recipients: input.recipientEmails,
    subject,
    html,
    text,
  })
}
