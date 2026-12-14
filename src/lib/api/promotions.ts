/** Admin Promotions, Invite/Discount/Voucher Codes & Referrals API (ADR-0013). */
import { adminJson } from '@/lib/api/auth'

export interface PromoCodeOut {
  id: number
  code: string
  kind: 'invite' | 'credit_voucher' | 'entitlement_grant' | 'discount'
  titleFa: string
  titleEn: string
  discountType: string
  discountValue: number | null
  maxDiscountAmount: number | null
  creditAmount: number | null
  grantPlanSlug: string | null
  grantGroupSlug: string | null
  maxUsesTotal: number | null
  maxUsesPerAccount: number
  usedCount: number
  expiresAt: string | null
  isActive: boolean
  createdAt: string
}

export interface ReferralConfigOut {
  isEnabled: boolean
  referrerCredits: number
  referredCredits: number
  referrerPoints: number
  referredPoints: number
  creditExpiresDays: number | null
  requireEmailVerified: boolean
  maxRewardedReferralsPerAccount: number
}

export interface ReferralEventOut {
  id: number
  referrerId: number
  referrerEmail: string
  referredId: number
  referredEmail: string
  codeUsed: string
  status: string
  referrerCreditsGranted: number
  referrerPointsGranted: number
  rejectionReason: string
  createdAt: string
}

const json = (payload: unknown) => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload),
})

export const fetchPromoCodes = (kind?: string, q?: string) => {
  const qs = new URLSearchParams()
  if (kind) qs.set('kind', kind)
  if (q) qs.set('q', q)
  return adminJson<{ items: PromoCodeOut[] }>(
    `/promotions/codes?${qs.toString()}`,
  )
}

export const createPromoCode = (payload: Record<string, unknown>) =>
  adminJson<{ promo: PromoCodeOut }>('/promotions/codes', {
    method: 'POST',
    ...json(payload),
  })

export const bulkCreatePromoCodes = (payload: Record<string, unknown>) =>
  adminJson<{ items: PromoCodeOut[] }>('/promotions/codes/bulk', {
    method: 'POST',
    ...json(payload),
  })

export const deletePromoCode = (id: number) =>
  adminJson<void>(`/promotions/codes/${id}`, { method: 'DELETE' })

export const fetchReferralConfig = () =>
  adminJson<{ config: ReferralConfigOut }>('/promotions/referral-config')

export const updateReferralConfig = (payload: Partial<ReferralConfigOut>) =>
  adminJson<{ config: ReferralConfigOut }>('/promotions/referral-config', {
    method: 'PUT',
    ...json(payload),
  })

export const fetchReferralEvents = (page = 1) =>
  adminJson<{ items: ReferralEventOut[]; page: number; total: number }>(
    `/promotions/referrals?page=${page}`,
  )

export const rejectReferralEvent = (id: number, reason: string) =>
  adminJson<{ status: string }>(`/promotions/referrals/${id}/reject`, {
    method: 'POST',
    ...json({ reason }),
  })
