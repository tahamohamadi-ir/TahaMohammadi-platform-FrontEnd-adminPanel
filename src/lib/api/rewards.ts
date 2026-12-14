/** Admin Gamification Point Rules, Catalog & Member Points API (ADR-0013). */
import { adminJson } from '@/lib/api/auth'
import type { PromoCodeOut } from '@/lib/api/promotions'

export interface PointRuleOut {
  id: number
  eventType: string
  titleFa: string
  titleEn: string
  pointsAwarded: number
  dailyCapPoints: number | null
  isActive: boolean
}

export interface RewardCatalogItemOut {
  id: number
  slug: string
  titleFa: string
  titleEn: string
  descriptionFa: string
  descriptionEn: string
  pointsCost: number
  rewardKind: 'personal_discount' | 'credit_pack' | 'entitlement_unlock'
  config: Record<string, unknown>
  maxRedemptionsPerAccount: number | null
  stockTotal: number | null
  redeemedCount: number
  isActive: boolean
}

export interface MemberPointsOut {
  wallet: { balance: number; lifetimeEarned: number; lifetimeSpent: number }
  referralCode: string
  referredBy: { memberId: number; email: string; status: string } | null
  referralsSent: {
    id: number
    referredId: number
    referredEmail: string
    status: string
    createdAt: string
  }[]
  ledger: {
    id: number
    eventType: string
    delta: number
    balanceAfter: number
    note: string
    createdAt: string
  }[]
  personalCodes: PromoCodeOut[]
}

const json = (payload: unknown) => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload),
})

export const fetchMemberPoints = (memberId: number) =>
  adminJson<MemberPointsOut>(`/members/${memberId}/points`)

export const adjustMemberPoints = (
  memberId: number,
  payload: { delta: number; reason: string },
) =>
  adminJson(`/members/${memberId}/points/adjust`, {
    method: 'POST',
    ...json(payload),
  })

export const fetchPointRules = () =>
  adminJson<{ items: PointRuleOut[] }>('/rewards/rules')

export const updatePointRules = (items: Partial<PointRuleOut>[]) =>
  adminJson<{ items: PointRuleOut[] }>('/rewards/rules', {
    method: 'PUT',
    ...json({ items }),
  })

export const fetchRewardCatalog = () =>
  adminJson<{ items: RewardCatalogItemOut[] }>('/rewards/catalog')

export const createRewardCatalogItem = (payload: Record<string, unknown>) =>
  adminJson<{ item: RewardCatalogItemOut }>('/rewards/catalog', {
    method: 'POST',
    ...json(payload),
  })

export const deleteRewardCatalogItem = (id: number) =>
  adminJson<void>(`/rewards/catalog/${id}`, { method: 'DELETE' })

export const fetchRewardRedemptions = () =>
  adminJson<{
    items: {
      id: number
      memberId: number
      memberEmail: string
      itemSlug: string
      titleFa: string
      titleEn: string
      pointsSpent: number
      issuedCode: string | null
      grantedCredits: number
      createdAt: string
    }[]
  }>('/rewards/redemptions')
