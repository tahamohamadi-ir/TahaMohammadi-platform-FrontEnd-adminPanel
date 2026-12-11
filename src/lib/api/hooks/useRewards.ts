import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '@/lib/api/rewards'

export function useMemberPoints(memberId: number | null) {
  return useQuery({
    queryKey: ['members', 'points', memberId] as const,
    queryFn: () => api.fetchMemberPoints(memberId as number),
    enabled: memberId !== null,
  })
}

export function useAdjustMemberPoints(memberId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: { delta: number; reason: string }) =>
      api.adjustMemberPoints(memberId, payload),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['members'] }),
  })
}

export function usePointRules() {
  return useQuery({
    queryKey: ['rewards', 'rules'] as const,
    queryFn: api.fetchPointRules,
  })
}

export function useUpdatePointRules() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.updatePointRules,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['rewards'] }),
  })
}

export function useRewardCatalog() {
  return useQuery({
    queryKey: ['rewards', 'catalog'] as const,
    queryFn: api.fetchRewardCatalog,
  })
}

export function useCreateRewardCatalogItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.createRewardCatalogItem,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['rewards'] }),
  })
}

export function useDeleteRewardCatalogItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.deleteRewardCatalogItem,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['rewards'] }),
  })
}

export function useRewardRedemptions() {
  return useQuery({
    queryKey: ['rewards', 'redemptions'] as const,
    queryFn: api.fetchRewardRedemptions,
  })
}
