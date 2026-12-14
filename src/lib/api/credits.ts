/** Admin Credits, Valuations & Multi-Unit Rate Cards API (ADR-0013). */
import { adminJson } from '@/lib/api/auth'

export interface WalletSummaryOut {
  available: number
  total: number
  reserved: number
  promo: number
  monthly: number
  purchased: number
  lifetimeEarned: number
  lifetimeSpent: number
}

export interface CreditLedgerEntryOut {
  id: number
  entryType: string
  bucket: string
  delta: number
  balanceAfter: number
  serviceKey: string
  featureKey: string
  unitType: string
  unitsConsumed: string | null
  note: string
  createdAt: string
  memberId?: number
  memberEmail?: string
}

export interface CreditValuationOut {
  id: number
  currency: 'IRT' | 'USD'
  amountPerCredit: string
  effectiveFrom: string
  isActive: boolean
  note: string
}

export interface FeatureRateCardOut {
  id: number
  featureKey: string
  serviceKey: string
  titleFa: string
  titleEn: string
  unitType: string
  unitSize: string
  roundingMode: 'ceil' | 'exact' | 'floor'
  baseCost: number
  unitCost: number
  minCost: number
  freeDailyUnits: string
  freeMonthlyUnits: string
  maxDailyCreditsPerUser: number | null
  globalDailyCreditCap: number | null
  providerCostPerUnitUsd: string | null
  isActive: boolean
}

const json = (payload: unknown) => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload),
})

export const fetchMemberWallet = (memberId: number) =>
  adminJson<{
    wallet: WalletSummaryOut
    valuations: Record<string, { currency: string; amountPerCredit: string }>
    entries: CreditLedgerEntryOut[]
  }>(`/members/${memberId}/wallet`)

export const adjustMemberCredits = (
  memberId: number,
  payload: {
    delta: number
    bucket?: string
    expiresDays?: number | null
    reason: string
  },
) =>
  adminJson<{ wallet: WalletSummaryOut }>(
    `/members/${memberId}/credits/adjust`,
    {
      method: 'POST',
      ...json(payload),
    },
  )

export const fetchValuations = () =>
  adminJson<{
    active: Record<string, { currency: string; amountPerCredit: string }>
    items: CreditValuationOut[]
  }>('/credits/valuations')

export const createValuation = (payload: {
  currency: 'IRT' | 'USD'
  amountPerCredit: string
  note?: string
}) =>
  adminJson<{ valuation: CreditValuationOut }>('/credits/valuations', {
    method: 'POST',
    ...json(payload),
  })

export const fetchRateCards = () =>
  adminJson<{ items: FeatureRateCardOut[] }>('/credits/rate-cards')

export const createRateCard = (payload: Record<string, unknown>) =>
  adminJson<{ rateCard: FeatureRateCardOut }>('/credits/rate-cards', {
    method: 'POST',
    ...json(payload),
  })

export const updateRateCard = (id: number, payload: Record<string, unknown>) =>
  adminJson<{ rateCard: FeatureRateCardOut }>(`/credits/rate-cards/${id}`, {
    method: 'PATCH',
    ...json(payload),
  })

export const deleteRateCard = (id: number) =>
  adminJson<void>(`/credits/rate-cards/${id}`, { method: 'DELETE' })

export const fetchGlobalLedger = (
  params: { page?: number; q?: string } = {},
) => {
  const qs = new URLSearchParams()
  if (params.page) qs.set('page', String(params.page))
  if (params.q) qs.set('q', params.q)
  return adminJson<{
    items: CreditLedgerEntryOut[]
    page: number
    pageSize: number
    total: number
  }>(`/credits/ledger?${qs.toString()}`)
}
