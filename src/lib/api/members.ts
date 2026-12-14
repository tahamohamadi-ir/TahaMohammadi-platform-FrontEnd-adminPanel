/**
 * Member management API (backend ADR-0012, `/api/v1/admin/members/*`).
 *
 * Hand-written types rather than generated ones: these endpoints are not in
 * `src/generated/admin-api` until the OpenAPI artifact is re-exported and
 * re-pinned. Every shape here mirrors `Docs/03-contracts/MEMBERSHIP-CONTRACT.md`
 * §4 and is replaced by the generated types at that point.
 */
import { adminJson } from '@/lib/api/auth'

export type MemberState = 'pending' | 'active' | 'suspended' | 'closed'
export type MembershipArea = 'learning'
export type MembershipRole = 'learner' | 'mentor' | 'instructor' | 'moderator'
export type MembershipState = 'active' | 'suspended'

export interface MemberRow {
  id: number
  email: string
  displayName: string
  handle: string | null
  locale: string
  state: MemberState
  emailVerified: boolean
  createdAt: string
  lastSeenAt: string | null
}

export interface MemberListOut {
  items: MemberRow[]
  page: number
  pageSize: number
  total: number
}

export interface MembershipOut {
  area: MembershipArea
  role: MembershipRole
  state: MembershipState
  grantedAt: string
}

export interface MemberEnrollmentOut {
  courseId: number
  courseSlug: string
  courseTitle: string
  locale: string
  state: 'active' | 'completed' | 'archived'
  source: string
  lessonsDone: number
  lessonsTotal: number
  percentComplete: number
  enrolledAt: string
  lastActivityAt: string | null
  completedAt: string | null
}

export interface MemberDetailOut {
  account: MemberRow & {
    bio: string
    timezone: string
    publicProfile: boolean
    marketingOptIn: boolean
    consentVersion: string
    consentedAt: string | null
    staffNotes: string
    closedAt: string | null
  }
  memberships: MembershipOut[]
  enrollments: MemberEnrollmentOut[]
  progress: {
    rev: number
    updatedAt: string
    lessonsTracked: number
    xp: number
  } | null
}

export interface MemberStatsOut {
  byState: Record<MemberState, number>
  total: number
  newLast7Days: number
  activeLearners: number
  enrollments: number
  coursesCompleted: number
}

export interface MemberFilters {
  q?: string
  state?: MemberState | ''
  area?: MembershipArea | ''
  role?: MembershipRole | ''
  page?: number
  pageSize?: number
}

export async function fetchMembers(
  filters: MemberFilters,
): Promise<MemberListOut> {
  const params = new URLSearchParams()
  if (filters.q) params.set('q', filters.q)
  if (filters.state) params.set('state', filters.state)
  if (filters.area) params.set('area', filters.area)
  if (filters.role) params.set('role', filters.role)
  params.set('page', String(filters.page ?? 1))
  params.set('pageSize', String(filters.pageSize ?? 25))
  return adminJson<MemberListOut>(`/members?${params.toString()}`)
}

export async function fetchMemberStats(): Promise<MemberStatsOut> {
  return adminJson<MemberStatsOut>('/members/stats')
}

export async function fetchMember(id: number): Promise<MemberDetailOut> {
  return adminJson<MemberDetailOut>(`/members/${id}`)
}

const jsonBody = (payload: unknown) => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload),
})

/** `state` accepts pending, active or suspended; closing has its own call. */
export async function updateMember(
  id: number,
  payload: { state?: MemberState; staffNotes?: string; displayName?: string },
): Promise<MemberDetailOut> {
  return adminJson<MemberDetailOut>(`/members/${id}`, {
    method: 'PATCH',
    ...jsonBody(payload),
  })
}

export async function grantMembership(
  id: number,
  payload: {
    area: MembershipArea
    role: MembershipRole
    state?: MembershipState
  },
): Promise<{ membership: MembershipOut }> {
  return adminJson<{ membership: MembershipOut }>(
    `/members/${id}/memberships`,
    {
      method: 'POST',
      ...jsonBody(payload),
    },
  )
}

export async function revokeMembership(
  id: number,
  area: MembershipArea,
): Promise<void> {
  return adminJson<void>(`/members/${id}/memberships/${area}`, {
    method: 'DELETE',
  })
}

export async function resendVerification(
  id: number,
): Promise<{ status: string }> {
  return adminJson<{ status: string }>(`/members/${id}/verification/resend`, {
    method: 'POST',
  })
}

/** Irreversible: the backend requires the explicit confirmation. */
export async function anonymizeMember(id: number): Promise<void> {
  return adminJson<void>(`/members/${id}/anonymize`, {
    method: 'POST',
    ...jsonBody({ confirm: true }),
  })
}

export async function enrollMember(
  id: number,
  courseId: number,
): Promise<{ enrollment: MemberEnrollmentOut }> {
  return adminJson<{ enrollment: MemberEnrollmentOut }>(
    `/members/${id}/enrollments`,
    {
      method: 'POST',
      ...jsonBody({ courseId }),
    },
  )
}

export interface CourseEnrollmentsOut {
  courseId: number
  total: number
  completed: number
  items: (MemberEnrollmentOut & {
    memberId: number
    email: string
    displayName: string
  })[]
}

export async function fetchCourseEnrollments(
  courseId: number,
): Promise<CourseEnrollmentsOut> {
  return adminJson<CourseEnrollmentsOut>(`/courses/${courseId}/enrollments`)
}

export interface MemberLearningDetailOut {
  courses: (MemberEnrollmentOut & {
    completedLessons: {
      lessonId: number
      lessonSlug: string
      lessonTitle: string
      doneAt: string | null
      quizCorrect: number
      quizTotal: number
    }[]
  })[]
  continueLesson: {
    courseSlug: string
    courseTitle: string
    lessonSlug: string
    lessonTitle: string
    locale: string
    href: string
  } | null
}

export async function verifyMemberManually(
  id: number,
): Promise<MemberDetailOut> {
  return adminJson<MemberDetailOut>(`/members/${id}/verify`, {
    method: 'POST',
    ...jsonBody({}),
  })
}

export async function fetchMemberLearningDetail(
  id: number,
): Promise<MemberLearningDetailOut> {
  return adminJson<MemberLearningDetailOut>(`/members/${id}/learning-detail`)
}

export async function addMemberGroup(
  id: number,
  payload: { groupId?: number; groupSlug?: string; role?: string },
): Promise<{
  group: {
    id: number
    slug: string
    nameFa: string
    nameEn: string
    role: string
  }
}> {
  return adminJson(`/members/${id}/groups`, {
    method: 'POST',
    ...jsonBody(payload),
  })
}

export async function removeMemberGroup(
  id: number,
  groupId: number,
): Promise<void> {
  return adminJson<void>(`/members/${id}/groups/${groupId}`, {
    method: 'DELETE',
  })
}
