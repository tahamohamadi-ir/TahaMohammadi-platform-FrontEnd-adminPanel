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
  position?: number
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
  /** "owner/repo:path" when the text is synced from the courses repo. */
  contentRepo?: string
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

/** Learning game (Back-End B4-01): XP rules, levels, celebrations and badges. */
export const XP_KEYS = [
  'step',
  'quiz_first',
  'quiz_later',
  'exercise',
  'predict',
  'goal',
  'lesson',
  'card',
] as const
export const CELEBRATION_KEYS = ['lesson', 'badge', 'level', 'goal'] as const
export const BADGE_ICONS = [
  'book',
  'stack',
  'crown',
  'target',
  'spark',
  'flame',
  'compass',
  'eye',
  'cards',
  'matrix',
  'trophy',
  'star',
] as const
/** rule type -> its fields (besides `type`). */
export const RULE_FIELDS: Record<string, ('n' | 'min' | 'chapter')[]> = {
  lessons_done: ['n'],
  quiz_streak: ['n'],
  streak_days: ['n'],
  goals_reached: ['n'],
  spot_correct: ['n'],
  cards_reviewed: ['n'],
  exam_score: ['min', 'chapter'],
  chapter_mastered: ['chapter'],
}

export interface GameSettings {
  locale: string
  xpRules: Record<string, number>
  levelNames: string[]
  levelStep: number
  celebrations: Record<string, string>
}

export interface BadgeRule {
  type: string
  n?: number
  min?: number
  chapter?: string
}

export interface Badge {
  id: number
  locale: string
  slug: string
  title: string
  description: string
  icon: string
  rule: BadgeRule
  position: number
  enabled: boolean
}

export type BadgeIn = Omit<Badge, 'id' | 'locale' | 'position'> & {
  position?: number
}

export function getGameSettings(locale: string): Promise<GameSettings> {
  return adminJson<GameSettings>(`/learning/game/${locale}`)
}

export function saveGameSettings(
  locale: string,
  body: Partial<Omit<GameSettings, 'locale'>>,
): Promise<GameSettings> {
  return adminJson<GameSettings>(`/learning/game/${locale}`, {
    method: 'PUT',
    headers: json,
    body: JSON.stringify(body),
  })
}

export function listBadges(locale: string): Promise<Badge[]> {
  return adminJson<Badge[]>(`/learning/game/${locale}/badges`)
}

export function createBadge(locale: string, body: BadgeIn): Promise<Badge> {
  return adminJson<Badge>(`/learning/game/${locale}/badges`, {
    method: 'POST',
    headers: json,
    body: JSON.stringify(body),
  })
}

export function updateBadge(
  id: number,
  body: Partial<BadgeIn>,
): Promise<Badge> {
  return adminJson<Badge>(`/learning/badges/${id}`, {
    method: 'PATCH',
    headers: json,
    body: JSON.stringify(body),
  })
}

export function deleteBadge(id: number): Promise<void> {
  return adminJson<void>(`/learning/badges/${id}`, { method: 'DELETE' })
}

// --- Language versions and parity (Learning v2 phase 2) ---------------------

export type VersionKind = 'course' | 'lesson'

export interface VersionOut {
  id: number
  locale: string
  slug: string
  title: string
  status: string
}

export interface TranslationInfo {
  id: number
  locale: string
  twin: VersionOut | null
  candidates: VersionOut[]
}

const versionPath = (kind: VersionKind, id: number) =>
  `/learning/${kind === 'course' ? 'courses' : 'lessons'}/${id}`

export function getTranslation(
  kind: VersionKind,
  id: number,
): Promise<TranslationInfo> {
  return adminJson<TranslationInfo>(`${versionPath(kind, id)}/translation`)
}

export function linkTranslation(
  kind: VersionKind,
  id: number,
  targetId: number,
): Promise<TranslationInfo> {
  return adminJson<TranslationInfo>(
    `${versionPath(kind, id)}/link-translation`,
    { method: 'POST', headers: json, body: JSON.stringify({ targetId }) },
  )
}

export function createSibling(
  kind: VersionKind,
  id: number,
): Promise<VersionOut> {
  return adminJson<VersionOut>(`${versionPath(kind, id)}/sibling`, {
    method: 'POST',
  })
}

export interface ParityIssue {
  code: string
  message: string
  locale: string | null
  line: number | null
}

export interface ParityResult {
  ok: boolean
  issues: ParityIssue[]
}

export function checkParity(fa: string, en: string): Promise<ParityResult> {
  return adminJson<ParityResult>('/learning/parity', {
    method: 'POST',
    headers: json,
    body: JSON.stringify({ fa, en }),
  })
}

/** Roadmaps (ROADMAP-V1, Back-End apps/api/admin_roadmaps.py). Text is written in
 * the courses repo; the admin only previews and publishes. */
export interface RoadmapAdmin {
  slug: string
  kind: 'subject' | 'role'
  domain: string
  status: string
  version: number
  locales: string[]
  titleFa: string
  titleEn: string
  nodeCount: number
  warningCount: number
  source: string
  syncedAt: string | null
  publishedAt: string | null
}

export interface RoadmapIssue {
  code: string
  path: string
  message: string
}

export interface RoadmapPreviewLink {
  kind: string
  ref: string
  title: string
  href: string | null
  published: boolean
}

export interface RoadmapPreviewNode {
  id: string
  importance: string
  label: string
  contentState: string
  links: RoadmapPreviewLink[]
}

export interface RoadmapPreview {
  title: string
  nodeCount: number
  onSiteCount: number
  stages: { id: string; title: string; nodes: RoadmapPreviewNode[] }[]
}

export interface RoadmapAdminDetail extends RoadmapAdmin {
  linkReport: RoadmapIssue[]
  preview: Record<string, RoadmapPreview>
}

export function listRoadmaps(): Promise<RoadmapAdmin[]> {
  return adminJson<RoadmapAdmin[]>('/learning/roadmaps')
}

export function getRoadmap(slug: string): Promise<RoadmapAdminDetail> {
  return adminJson<RoadmapAdminDetail>(
    `/learning/roadmaps/${encodeURIComponent(slug)}`,
  )
}

export function setRoadmapPublished(
  slug: string,
  published: boolean,
): Promise<RoadmapAdmin> {
  return adminJson<RoadmapAdmin>(
    `/learning/roadmaps/${encodeURIComponent(slug)}/${published ? 'publish' : 'unpublish'}`,
    { method: 'POST' },
  )
}
