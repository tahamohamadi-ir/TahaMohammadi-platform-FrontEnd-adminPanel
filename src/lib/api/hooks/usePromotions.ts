import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '@/lib/api/promotions'

export function usePromoCodes(kind?: string, q?: string) {
  return useQuery({
    queryKey: ['promotions', 'codes', kind ?? '', q ?? ''] as const,
    queryFn: () => api.fetchPromoCodes(kind, q),
  })
}

export function useCreatePromoCode() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.createPromoCode,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['promotions'] }),
  })
}

export function useBulkCreatePromoCodes() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.bulkCreatePromoCodes,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['promotions'] }),
  })
}

export function useDeletePromoCode() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.deletePromoCode,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['promotions'] }),
  })
}

export function useReferralConfig() {
  return useQuery({
    queryKey: ['promotions', 'referral-config'] as const,
    queryFn: api.fetchReferralConfig,
  })
}

export function useUpdateReferralConfig() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.updateReferralConfig,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['promotions'] }),
  })
}

export function useReferralEvents(page = 1) {
  return useQuery({
    queryKey: ['promotions', 'referrals', page] as const,
    queryFn: () => api.fetchReferralEvents(page),
  })
}

export function useRejectReferralEvent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      api.rejectReferralEvent(id, reason),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['promotions'] }),
  })
}
