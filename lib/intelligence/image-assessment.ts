import type { ImageAssessmentReport, TriageAnalysis } from '@/lib/types'

export function buildImageAssessmentReport(input: {
  imageName: string
  fileSizeBytes?: number
  title: string
  location: string
  details?: string
  analysis?: Pick<
    TriageAnalysis,
    'category' | 'displayDepartment' | 'department' | 'priorityLabel' | 'priority' | 'riskScore' | 'safetyRisk'
  >
}): ImageAssessmentReport {
  const category = input.analysis?.category ?? 'Campus Issue Inspection'
  const deptRec =
    input.analysis?.displayDepartment ?? input.analysis?.department ?? 'Campus Administration'
  const priorityRec =
    input.analysis?.priorityLabel ??
    (input.analysis?.priority
      ? input.analysis.priority.charAt(0).toUpperCase() + input.analysis.priority.slice(1)
      : 'Medium')
  const riskScore = input.analysis?.riskScore ?? 48
  const isSafety = Boolean(input.analysis?.safetyRisk)
  const fileSizeKb =
    typeof input.fileSizeBytes === 'number' && input.fileSizeBytes > 0
      ? Math.max(1, Math.round(input.fileSizeBytes / 1024))
      : undefined
  const detailHint = input.details?.trim()
    ? ` Logged notes ("${input.details.trim().slice(0, 90)}") were correlated alongside the upload.`
    : ''

  return {
    imageReceived: true,
    imageName: input.imageName || 'Campus_Attachment.jpg',
    fileSizeKb,
    issueAssessment: `Image file ("${input.imageName}") received and linked with "${input.title || category}" at ${input.location || 'campus premises'}.${detailHint} Context aligns with ${category} triage without automated visual verification.`,
    riskAnalysis: `${priorityRec} intake risk (${riskScore}/100). ${isSafety ? 'Hazard signals detected — prioritize physical safety check upon staff arrival.' : 'Standard inspection readiness recommended when assigned staff reviews attached evidence.'}`,
    departmentRecommendation: deptRec,
    priorityRecommendation: priorityRec,
    disclaimer:
      'Preliminary Image Assessment Only — does not claim automated visual verification. Physical condition is confirmed on site by assigned ResolveX staff.',
    generatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  }
}

export function formatImageAssessmentText(
  report: ImageAssessmentReport,
  complaintTitle?: string,
  complaintLocation?: string,
): string {
  return [
    'RESOLVEX CAMPUS INTELLIGENCE ENGINE — IMAGE ASSESSMENT REPORT',
    '=============================================================',
    `Status: Image Received (${report.imageName}${report.fileSizeKb ? ` · ${report.fileSizeKb} KB` : ''})`,
    `Generated: ${report.generatedAt}`,
    complaintTitle ? `Complaint Draft: ${complaintTitle}` : null,
    complaintLocation ? `Location: ${complaintLocation}` : null,
    '',
    `Issue Assessment:\n${report.issueAssessment}`,
    '',
    `Risk Analysis:\n${report.riskAnalysis}`,
    '',
    `Department Recommendation: ${report.departmentRecommendation}`,
    `Priority Recommendation: ${report.priorityRecommendation}`,
    '',
    `Verification Notice:\n${report.disclaimer}`,
  ]
    .filter((line): line is string => line !== null)
    .join('\n')
}
