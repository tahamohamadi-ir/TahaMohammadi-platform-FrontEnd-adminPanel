/** Admin Access Control, Plans, Cohorts & Entitlements API (ADR-0013). */
import { adminJson } from '@/lib/api/auth'

export type TargetType =
  | 'section'
  | 'course'
  | 'chapter'
  | 'lesson'
  | 'article'
  | 'tool'
  | 'service'
  | 'feature'

export type AccessMode =
  'public' | 'authenticated' | 'entitled' | 'credit_gated' | 'staff_only'

export interface AccessPolicyOut {
  id: number
  targetType: TargetType
  targetKey: string
  accessMode: AccessMode
  previewMode: string
  creditCost: number | null
  requiredPlanSlugs: string[]
  isActive: boolean
  note: string
  updatedAt: string
}

export interface AccessTreeNodeOut {
  targetKey: string
  slug: string
  title: string
  effectiveMode: AccessMode
  inheritedFrom: string
  policy: AccessPolicyOut | null
}

export interface AccessTreeCourseOut extends AccessTreeNodeOut {
  chapters: (AccessTreeNodeOut & { lessons: AccessTreeNodeOut[] })[]
}

export interface PlanOut {
  id: number
  slug: string
  titleFa: string
  titleEn: string
  descriptionFa: string
  descriptionEn: string
  includedScopes: { targetType: string; targetKey: string }[]
  monthlyCreditGrant: number
  durationDays: number | null
  priceIrt: number | null
  priceUsdCents: number | null
  isActive: boolean
  sortOrder: number
  updatedAt: string
}

export interface EntitlementOut {
  id: number
  accountId: number | null
  groupId: number | null
  groupSlug: string | null
  planId: number | null
  planSlug: string | null
  scopeType: string
  scopeKey: string
  source: string
  quotaTotal: number | null
  quotaUsed: number
  quotaRemaining: number | null
  startsAt: string | null
  expiresAt: string | null
  revokedAt: string | null
  isActive: boolean
  reason: string
  createdAt: string
}

export interface MemberGroupOut {
  id: number
  slug: string
  nameFa: string
  nameEn: string
  description: string
  isActive: boolean
  memberCount: number
  createdAt: string
  entitlements?: EntitlementOut[]
}

const json = (payload: unknown) => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload),
})

export const fetchPolicies = () =>
  adminJson<{ items: AccessPolicyOut[] }>('/access/policies')

export const upsertPolicy = (payload: {
  targetType: string
  targetKey: string
  accessMode: AccessMode
  creditCost?: number | null
  note?: string
}) =>
  adminJson<{ policy: AccessPolicyOut }>('/access/policies', {
    method: 'POST',
    ...json(payload),
  })

export const deletePolicy = (id: number) =>
  adminJson<void>(`/access/policies/${id}`, { method: 'DELETE' })

export const fetchAccessTree = (courseSlug?: string) =>
  adminJson<{
    learningSectionPolicy: AccessPolicyOut | null
    courses: AccessTreeCourseOut[]
  }>(
    `/access/tree${courseSlug ? `?courseSlug=${encodeURIComponent(courseSlug)}` : ''}`,
  )

export const fetchGroups = () =>
  adminJson<{ items: MemberGroupOut[] }>('/access/groups')

export const createGroup = (payload: {
  slug: string
  nameFa: string
  nameEn?: string
  description?: string
}) =>
  adminJson<{ group: MemberGroupOut }>('/access/groups', {
    method: 'POST',
    ...json(payload),
  })

export const grantGroupEntitlement = (
  groupId: number,
  payload: {
    planSlug?: string
    scopeType?: string
    scopeKey?: string
    durationDays?: number | null
    quotaTotal?: number | null
    reason?: string
  },
) =>
  adminJson<{ entitlement: EntitlementOut }>(
    `/access/groups/${groupId}/entitlements`,
    { method: 'POST', ...json(payload) },
  )

export const fetchPlans = () => adminJson<{ items: PlanOut[] }>('/plans')

export const createPlan = (payload: Record<string, unknown>) =>
  adminJson<{ plan: PlanOut }>('/plans', { method: 'POST', ...json(payload) })

export const updatePlan = (id: number, payload: Record<string, unknown>) =>
  adminJson<{ plan: PlanOut }>(`/plans/${id}`, {
    method: 'PATCH',
    ...json(payload),
  })

export const deletePlan = (id: number) =>
  adminJson<void>(`/plans/${id}`, { method: 'DELETE' })

export const fetchMemberEntitlements = (memberId: number) =>
  adminJson<{
    groups: {
      id: number
      slug: string
      nameFa: string
      nameEn: string
      role: string
    }[]
    items: EntitlementOut[]
  }>(`/members/${memberId}/entitlements`)

export const grantMemberEntitlement = (
  memberId: number,
  payload: {
    planSlug?: string
    scopeType?: string
    scopeKey?: string
    durationDays?: number | null
    quotaTotal?: number | null
    reason?: string
  },
) =>
  adminJson<{ entitlement: EntitlementOut }>(
    `/members/${memberId}/entitlements`,
    { method: 'POST', ...json(payload) },
  )

export const revokeMemberEntitlement = (memberId: number, entId: number) =>
  adminJson<void>(`/members/${memberId}/entitlements/${entId}`, {
    method: 'DELETE',
  })
