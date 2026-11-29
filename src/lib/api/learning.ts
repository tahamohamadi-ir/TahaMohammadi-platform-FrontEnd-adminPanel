import { adminJson } from '@/lib/api/auth'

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
