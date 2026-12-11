'use client'

import { useState } from 'react'
import { Camera, CheckCircle2, Download, FileText } from 'lucide-react'
import { formatImageAssessmentText } from '@/lib/intelligence/image-assessment'
import type { ImageAssessmentReport } from '@/lib/types'

export function ImageAssessmentPanel({
  report,
  imageDataUrl,
  complaintTitle,
  complaintLocation,
}: {
  report: ImageAssessmentReport
  imageDataUrl?: string
  complaintTitle?: string
  complaintLocation?: string
}) {
  const [reportOpen, setReportOpen] = useState(false)

  function handleDownloadReport() {
    const body = formatImageAssessmentText(report, complaintTitle, complaintLocation)
    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `resolvex-image-assessment-${Date.now()}.txt`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section
      aria-label="Image Assessment"
      className="rounded-2xl border border-border/75 bg-surface/55 p-5 text-left shadow-[0_6px_18px_-10px_rgba(19,38,56,0.08)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3.5">
        <div className="flex items-center gap-3">
          {imageDataUrl ? (
            <img
              src={imageDataUrl}
              alt={report.imageName}
              className="size-11 rounded-xl border object-cover"
            />
          ) : (
            <span className="flex size-10 items-center justify-center rounded-xl bg-accent-soft text-copper">
              <Camera className="size-4" aria-hidden />
            </span>
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success">
                <CheckCircle2 className="size-3" aria-hidden />
                Image Received
              </span>
              {report.fileSizeKb && (
                <span className="font-mono text-[11px] text-muted-foreground">{report.fileSizeKb} KB</span>
              )}
            </div>
            <p className="mt-1 text-xs font-semibold text-foreground">{report.imageName}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setReportOpen((v) => !v)}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <FileText className="size-3.5" aria-hidden />
          {reportOpen ? 'Hide Report' : 'Generate Report'}
        </button>
      </div>

      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-background px-4 py-3 sm:col-span-2">
          <dt className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Issue Assessment
          </dt>
          <dd className="mt-1 text-xs leading-relaxed text-foreground">{report.issueAssessment}</dd>
        </div>

        <div className="rounded-xl bg-background px-4 py-3 sm:col-span-2">
          <dt className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Risk Analysis
          </dt>
          <dd className="mt-1 text-xs leading-relaxed text-foreground">{report.riskAnalysis}</dd>
        </div>

        <div className="rounded-xl bg-background px-4 py-3">
          <dt className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Department Recommendation
          </dt>
          <dd className="mt-1 text-xs font-semibold text-foreground">{report.departmentRecommendation}</dd>
        </div>

        <div className="rounded-xl bg-background px-4 py-3">
          <dt className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Priority Recommendation
          </dt>
          <dd className="mt-1 text-xs font-semibold text-copper">{report.priorityRecommendation}</dd>
        </div>
      </dl>

      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">{report.disclaimer}</p>

      {reportOpen && (
        <div className="mt-4 rounded-xl border border-border/75 bg-card p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold tracking-wider text-copper uppercase">
              Generated Image Assessment Report
            </p>
            <button
              type="button"
              onClick={handleDownloadReport}
              className="inline-flex items-center gap-1 rounded-lg bg-surface px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-surface/80"
            >
              <Download className="size-3" aria-hidden />
              Download .TXT
            </button>
          </div>
          <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-foreground/90">
            {formatImageAssessmentText(report, complaintTitle, complaintLocation)}
          </pre>
        </div>
      )}
    </section>
  )
}
