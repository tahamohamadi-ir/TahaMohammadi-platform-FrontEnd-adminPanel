/** Admin Access Control, Plans, Cohorts & Entitlements API (ADR-0013). */
import { adminJson } from '@/lib/api/auth'

export type TargetType =
  | 'section'
  | 'course'
  | 'chapter'
  | 'lesson'
  | 'project'
  | 'book'
  | 'article'
  | 'tool'
  | 'service'
  | 'feature'

export type AccessMode =
  'public' | 'authenticated' | 'entitled' | 'credit_gated' | 'staff_only'

export type DeniedVisibility = 'show_locked' | 'hide'

export type PreviewMode = 'none' | 'summary' | 'first_n_blocks'

export type EntitlementEffect = 'allow' | 'deny'

export interface AccessPolicyOut {
  id: number
  targetType: TargetType
  targetKey: string
  accessMode: AccessMode
  previewMode: string
  previewBlocks?: number
  deniedVisibility?: DeniedVisibility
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
  effect?: EntitlementEffect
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

export interface AccessCatalogItemOut {
  targetType: TargetType
  targetKey: string
  parentKey: string
  titleFa: string
  titleEn: string
  effectiveAccessMode: AccessMode
  effectiveDeniedVisibility: DeniedVisibility
  effectivePreviewMode: PreviewMode
  effectivePreviewBlocks: number
  inheritedFrom: string
  directPolicy: AccessPolicyOut | null
  allowCount: number
  denyCount: number
}

export interface AccessItemGrantOut {
  id: number
  ownerType: 'account' | 'group'
  ownerId: number
  ownerLabel: string
  effect: EntitlementEffect
  scopeType: string
  scopeKey: string
  inherited: boolean
  expiresAt: string | null
  reason: string
}

export interface AccessItemDetailOut {
  targetType: TargetType
  targetKey: string
  effectiveDecision: {
    targetType: string
    targetKey: string
    allowed: boolean
    accessMode: AccessMode
    reason: string
    inheritedFrom: string
    previewMode: PreviewMode
    previewBlocks: number
    deniedVisibility: DeniedVisibility
  }
  inheritanceChain: { targetType: string; targetKey: string }[]
  directPolicy: AccessPolicyOut | null
  entitlements: AccessItemGrantOut[]
}

export interface GroupDetailOut {
  group: MemberGroupOut
  members: {
    accountId: number
    email: string
    displayName: string
    role: string
    joinedAt: string
  }[]
  entitlements: EntitlementOut[]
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
  deniedVisibility?: DeniedVisibility
  previewMode?: PreviewMode
  previewBlocks?: number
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
    effect?: EntitlementEffect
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
    effect?: EntitlementEffect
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

export const fetchAccessCatalog = (params?: { type?: string; q?: string }) => {
  const qs = new URLSearchParams()
  if (params?.type) qs.set('type', params.type)
  if (params?.q) qs.set('q', params.q)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return adminJson<{ items: AccessCatalogItemOut[] }>(
    `/access/catalog${suffix}`,
  )
}

export const fetchAccessItemDetail = (
  targetType: string,
  targetKey: string,
  chapterKey?: string,
) => {
  const encodedKey = targetKey
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/')
  const qs = chapterKey
    ? `?chapterKey=${encodeURIComponent(chapterKey)}`
    : ''
  return adminJson<AccessItemDetailOut>(
    `/access/items/${encodeURIComponent(targetType)}/${encodedKey}${qs}`,
  )
}

export const bulkUpsertPolicy = (payload: {
  targets: { targetType: string; targetKey: string }[]
  accessMode: AccessMode
  deniedVisibility: DeniedVisibility
  previewMode?: PreviewMode
  previewBlocks?: number
  note?: string
}) =>
  adminJson<{ policies: AccessPolicyOut[]; count: number }>(
    '/access/bulk-policy',
    { method: 'POST', ...json(payload) },
  )

export const bulkEntitlements = (payload: {
  action: 'grant' | 'revoke'
  effect?: EntitlementEffect
  accountIds?: number[]
  groupIds?: number[]
  targets: { targetType: string; targetKey: string }[]
  expiresAt?: string | null
  reason?: string
}) =>
  adminJson<{
    action: string
    created: number
    skipped: number
    revoked: number
  }>('/access/bulk-entitlements', { method: 'POST', ...json(payload) })

export const fetchGroupDetail = (groupId: number) =>
  adminJson<GroupDetailOut>(`/access/groups/${groupId}/detail`)
