import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '@/lib/api/credits'

export function useMemberWallet(memberId: number | null) {
  return useQuery({
    queryKey: ['members', 'wallet', memberId] as const,
    queryFn: () => api.fetchMemberWallet(memberId as number),
    enabled: memberId !== null,
  })
}

export function useAdjustMemberCredits(memberId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: Parameters<typeof api.adjustMemberCredits>[1]) =>
      api.adjustMemberCredits(memberId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['members'] })
      void qc.invalidateQueries({ queryKey: ['credits'] })
    },
  })
}

export function useValuations() {
  return useQuery({
    queryKey: ['credits', 'valuations'] as const,
    queryFn: api.fetchValuations,
  })
}

export function useCreateValuation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.createValuation,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['credits'] }),
  })
}

export function useRateCards() {
  return useQuery({
    queryKey: ['credits', 'rate-cards'] as const,
    queryFn: api.fetchRateCards,
  })
}

export function useCreateRateCard() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.createRateCard,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['credits'] }),
  })
}

export function useDeleteRateCard() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.deleteRateCard,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['credits'] }),
  })
}

export function useGlobalLedger(params: { page?: number; q?: string } = {}) {
  return useQuery({
    queryKey: ['credits', 'ledger', params] as const,
    queryFn: () => api.fetchGlobalLedger(params),
  })
}
