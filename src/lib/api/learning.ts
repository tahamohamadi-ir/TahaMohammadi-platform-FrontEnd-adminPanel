import { adminJson } from '@/lib/api/auth'
import { adminFetch } from '@/lib/api/client'

/** Learning admin routes (Back-End apps/api/admin_learning.py). */
export interface ChapterOut {
  id: number
  courseId: number
  slug: string
  title: string
  summary: string
  sourceRef: string
  position: number
  lessonCount: number
}

export interface ChapterIn {
  slug: string
  title: string
  summary?: string
  sourceRef?: string
}

const json = { 'Content-Type': 'application/json' }

export function listChapters(courseId: number): Promise<ChapterOut[]> {
  return adminJson<ChapterOut[]>(`/learning/courses/${courseId}/chapters`)
}

export function createChapter(
  courseId: number,
  body: ChapterIn,
): Promise<ChapterOut> {
  return adminJson<ChapterOut>(`/learning/courses/${courseId}/chapters`, {
    method: 'POST',
    headers: json,
    body: JSON.stringify(body),
  })
}

export function updateChapter(
  id: number,
  body: Partial<ChapterIn>,
): Promise<ChapterOut> {
  return adminJson<ChapterOut>(`/learning/chapters/${id}`, {
    method: 'PATCH',
    headers: json,
    body: JSON.stringify(body),
  })
}

export function deleteChapter(id: number): Promise<void> {
  return adminJson<void>(`/learning/chapters/${id}`, { method: 'DELETE' })
}

export function reorderChapters(
  courseId: number,
  ids: number[],
): Promise<ChapterOut[]> {
  return adminJson<ChapterOut[]>(
    `/learning/courses/${courseId}/chapters/reorder`,
    {
      method: 'POST',
      headers: json,
      body: JSON.stringify({ ids }),
    },
  )
}

// ---------------------------------------------------------------- Learning v2

/** One error or warning of an LMD bundle check (Docs/03-contracts/LMD-BUNDLE-V2.md §E). */
export interface BundleIssue {
  code: string
  locale: string | null
  line: number | null
  message: string
}

export type ImportAction = 'create' | 'update' | 'unchanged' | 'blocked'

export interface ImportLessonRow {
  slug: string
  chapter: string
  action: ImportAction
  locales: Record<string, { id: number | null; status: string | null }>
  errors: BundleIssue[]
  warnings: BundleIssue[]
}

export interface ImportReport {
  ok: boolean
  chapters: { slug: string; action: ImportAction; locales: string[] }[]
  lessons: ImportLessonRow[]
  errors: BundleIssue[]
  committed?: { chapters: number; lessons: number; courses: number } | null
}

/** Result of preview/commit: the check report plus the HTTP status, because
 * 409 (warnings not accepted) and 422 (errors) also carry a report. */
export interface ImportResult {
  status: number
  report: ImportReport
}

async function importCall(
  courseId: number,
  step: 'preview' | 'commit',
  text: string,
  acceptWarnings: boolean,
): Promise<ImportResult> {
  const response = await adminFetch(
    `/learning/courses/${courseId}/import/${step}`,
    {
      method: 'POST',
      headers: json,
      body: JSON.stringify({ text, acceptWarnings }),
    },
  )
  if ([200, 409, 422].includes(response.status)) {
    const body = (await response.json()) as Partial<ImportReport>
    if (Array.isArray(body.lessons)) {
      return { status: response.status, report: body as ImportReport }
    }
  }
  throw new Error(`Import ${step} failed (HTTP ${response.status}).`)
}

export function previewImport(
  courseId: number,
  text: string,
): Promise<ImportResult> {
  return importCall(courseId, 'preview', text, false)
}

export function commitImport(
  courseId: number,
  text: string,
  acceptWarnings: boolean,
): Promise<ImportResult> {
  return importCall(courseId, 'commit', text, acceptWarnings)
}

export interface ReviewChecks {
  solutions: boolean
  answers: boolean
  translation: boolean
}

export interface LessonLearning {
  id: number
  locale: string
  status: string
  reviewChecks: ReviewChecks
  concepts: string[]
  requires: string[]
  twin: { id: number; locale: string; status: string } | null
  courseLessons: { slug: string; title: string }[]
}

export function getLessonLearning(id: number): Promise<LessonLearning> {
  return adminJson<LessonLearning>(`/learning/lessons/${id}/learning`)
}

export function putLessonLearning(
  id: number,
  body: { concepts?: string[]; requires?: string[] },
): Promise<LessonLearning> {
  return adminJson<LessonLearning>(`/learning/lessons/${id}/learning`, {
    method: 'PUT',
    headers: json,
    body: JSON.stringify(body),
  })
}

export function patchReviewChecks(
  id: number,
  body: Partial<ReviewChecks>,
): Promise<{ reviewChecks: ReviewChecks }> {
  return adminJson(`/learning/lessons/${id}/review-checks`, {
    method: 'PATCH',
    headers: json,
    body: JSON.stringify(body),
  })
}

export interface PairMember {
  id: number
  locale: string
  status: string
  publishedAt: string | null
  reviewChecks: ReviewChecks
}

export function publishPair(
  id: number,
  confirmSingle = false,
): Promise<{ lessons: PairMember[] }> {
  return adminJson(`/learning/lessons/${id}/publish-pair`, {
    method: 'POST',
    headers: json,
    body: JSON.stringify({ confirmSingle }),
  })
}

export interface BuildRun {
  status: string | null
  conclusion: string | null
  createdAt: string | null
  htmlUrl: string | null
  event: string | null
}

export interface BuildStatus {
  configured: boolean
  error?: boolean
  runs: BuildRun[]
}

export function getBuildStatus(): Promise<BuildStatus> {
  return adminJson<BuildStatus>('/learning/build-status')
}
