import { adminFetch } from '@/lib/api/client'

export type ResumeVariant = 'academic' | 'industry'
export type ResumeLocale = 'en' | 'fa'

export interface ResumeLink {
  label: string
  url: string
}

export interface ResumeHeader {
  fullName?: string
  headline?: string
  location?: string
  email?: string
  updatedAt?: string
  links?: ResumeLink[]
}

export interface ResumeEducationItem {
  degree?: string
  institution?: string
  period?: string
  gpa?: string
  details?: string
}

export interface ResumeExperienceItem {
  role?: string
  organization?: string
  period?: string
  highlights?: string[]
}

export interface ResumeProjectItem {
  title?: string
  period?: string
  summary?: string
  caveat?: string
  url?: string
}

export interface ResumePublicationItem {
  title?: string
  status?: string
}

export interface ResumeSkillGroup {
  category?: string
  items?: string
}

export interface ResumeCertificateItem {
  title?: string
  issuer?: string
  hours?: string
}

export interface ResumeLanguageItem {
  name?: string
  level?: string
}

export interface ResumeData {
  header?: ResumeHeader
  summary?: string
  researchInterests?: string[]
  education?: ResumeEducationItem[]
  experience?: ResumeExperienceItem[]
  projects?: ResumeProjectItem[]
  publications?: ResumePublicationItem[]
  skills?: ResumeSkillGroup[]
  certificates?: ResumeCertificateItem[]
  languages?: ResumeLanguageItem[]
}

export interface ResumeSummary {
  id: number
  variant: ResumeVariant
  locale: ResumeLocale
  title: string
  status: string
  updatedAt: string
  publishedAt: string | null
}

export interface ResumeDetail extends ResumeSummary {
  data: ResumeData
}

export async function listResumes(): Promise<ResumeSummary[]> {
  const res = await adminFetch('/resumes')
  if (!res.ok) throw new Error(`Failed to list resumes (${res.status})`)
  return (await res.json()) as ResumeSummary[]
}

export async function fetchResume(
  variant: ResumeVariant,
  locale: ResumeLocale,
): Promise<ResumeDetail | null> {
  const res = await adminFetch(`/resumes/${variant}/${locale}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Failed to load resume (${res.status})`)
  return (await res.json()) as ResumeDetail
}

export async function saveResume(
  variant: ResumeVariant,
  locale: ResumeLocale,
  payload: { title?: string; data?: ResumeData; status?: string },
  ifMatch?: string,
): Promise<ResumeDetail> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (ifMatch) headers['If-Match'] = ifMatch
  const res = await adminFetch(`/resumes/${variant}/${locale}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    throw new Error(`Save failed (${res.status})`)
  }
  return (await res.json()) as ResumeDetail
}
