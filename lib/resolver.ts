import { z } from 'zod'
import type { DepartmentName, Priority } from '@/lib/types'

export const departmentDirectory: Record<
  DepartmentName,
  { ownerId: string; owner: string; head: string; slaDefault: number }
> = {
  Electrical: {
    ownerId: 'staff-electrical',
    owner: 'Electrical Department',
    head: 'Head · Electrical Department',
    slaDefault: 12,
  },
  Plumbing: {
    ownerId: 'staff-maintenance',
    owner: 'Maintenance',
    head: 'Head · Campus Maintenance & Plumbing',
    slaDefault: 18,
  },
  IT: {
    ownerId: 'staff-it',
    owner: 'IT Services',
    head: 'Head · IT Services',
    slaDefault: 16,
  },
  Hostel: {
    ownerId: 'staff-hostel',
    owner: 'Hostel Management',
    head: 'Chief Warden · Hostel Management',
    slaDefault: 24,
  },
  Administration: {
    ownerId: 'staff-administration',
    owner: 'Administration',
    head: 'Registrar · Campus Administration',
    slaDefault: 48,
  },
  Security: {
    ownerId: 'staff-security',
    owner: 'Security',
    head: 'Chief Security Officer · Security',
    slaDefault: 4,
  },
}

export const departmentList = Object.keys(departmentDirectory) as [DepartmentName, ...DepartmentName[]]

export const defaultCategories = [
  'Fire & Safety Hazard',
  'Electrical Fault',
  'Plumbing & Water',
  'IT & Network',
  'Hostel Maintenance',
  'Equipment Malfunction',
  'Administration & Academics',
  'Security & Access',
  'General Request',
] as const

export const complaintInputSchema = z.object({
  title: z.string().trim().min(3).max(160),
  location: z.string().trim().min(2).max(120),
  details: z.string().trim().max(1500).optional().default(''),
  isEmergency: z.boolean().optional().default(false),
  languageHint: z.enum(['en-IN', 'hi-IN']).optional(),
})

export const triageSchema = z.object({
  category: z.string(),
  department: z.enum(departmentList),
  priority: z.enum(['critical', 'high', 'medium', 'low'] as [Priority, ...Priority[]]),
  slaHours: z.number().int().min(1).max(168),
  estimatedResolutionText: z.string(),
  summary: z.string(),
  reasoning: z.string(),
  safetyRisk: z.boolean(),
  isEmergency: z.boolean(),
  emergencyKeywords: z.array(z.string()).max(6),
  confidence: z.number().min(0.6).max(0.99),
  detectedLanguage: z.enum(['English', 'Hindi', 'Bilingual (Hindi + English)']),
  selfHelp: z.array(z.string()).max(3),
})

export const ticketInputSchema = z.object({
  id: z.string().max(24),
  title: z.string().max(180),
  description: z.string().max(1500).optional().default(''),
  location: z.string().max(120),
  category: z.string().max(60),
  department: z.enum(departmentList).optional().default('Electrical'),
  priority: z.enum(['critical', 'high', 'medium', 'low']),
})

export const resolutionSchema = z.object({
  diagnosis: z.string(),
  steps: z
    .array(z.object({ title: z.string(), detail: z.string() }))
    .min(2)
    .max(6),
  materials: z.array(z.string()).max(6),
  estimatedHours: z.number().min(0.25).max(72),
  safetyNote: z.string(),
  studentUpdate: z.string(),
})
