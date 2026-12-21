import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '@/lib/api/access'

export function useAccessTree(courseSlug?: string) {
  return useQuery({
    queryKey: ['access', 'tree', courseSlug ?? ''] as const,
    queryFn: () => api.fetchAccessTree(courseSlug),
  })
}

export function useAccessPolicies() {
  return useQuery({
    queryKey: ['access', 'policies'] as const,
    queryFn: api.fetchPolicies,
  })
}

export function useUpsertPolicy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.upsertPolicy,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['access'] }),
  })
}

export function useDeletePolicy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.deletePolicy,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['access'] }),
  })
}

export function useGroups() {
  return useQuery({
    queryKey: ['access', 'groups'] as const,
    queryFn: api.fetchGroups,
  })
}

export function useCreateGroup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.createGroup,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['access'] }),
  })
}

export function useGrantGroupEntitlement(groupId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: Parameters<typeof api.grantGroupEntitlement>[1]) =>
      api.grantGroupEntitlement(groupId, payload),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['access'] }),
  })
}

export function usePlans() {
  return useQuery({
    queryKey: ['plans'] as const,
    queryFn: api.fetchPlans,
  })
}

export function useCreatePlan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.createPlan,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['plans'] }),
  })
}

export function useDeletePlan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.deletePlan,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['plans'] }),
  })
}

export function useMemberEntitlements(memberId: number | null) {
  return useQuery({
    queryKey: ['members', 'entitlements', memberId] as const,
    queryFn: () => api.fetchMemberEntitlements(memberId as number),
    enabled: memberId !== null,
  })
}

export function useGrantMemberEntitlement(memberId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: Parameters<typeof api.grantMemberEntitlement>[1]) =>
      api.grantMemberEntitlement(memberId, payload),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['members'] }),
  })
}

export function useRevokeMemberEntitlement(memberId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (entId: number) => api.revokeMemberEntitlement(memberId, entId),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['members'] }),
  })
}

export function useAccessCatalog(params?: { type?: string; q?: string }) {
  return useQuery({
    queryKey: [
      'access',
      'catalog',
      params?.type ?? '',
      params?.q ?? '',
    ] as const,
    queryFn: () => api.fetchAccessCatalog(params),
  })
}

export function useAccessItemDetail(
  targetType: string | null,
  targetKey: string | null,
  chapterKey?: string,
) {
  return useQuery({
    queryKey: [
      'access',
      'item',
      targetType ?? '',
      targetKey ?? '',
      chapterKey ?? '',
    ] as const,
    queryFn: () =>
      api.fetchAccessItemDetail(
        targetType as string,
        targetKey as string,
        chapterKey,
      ),
    enabled: Boolean(targetType && targetKey),
  })
}

export function useBulkUpsertPolicy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.bulkUpsertPolicy,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['access'] })
      void qc.invalidateQueries({ queryKey: ['members'] })
    },
  })
}

export function useBulkEntitlements() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.bulkEntitlements,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['access'] })
      void qc.invalidateQueries({ queryKey: ['members'] })
    },
  })
}

export function useGroupDetail(groupId: number | null) {
  return useQuery({
    queryKey: ['access', 'group-detail', groupId] as const,
    queryFn: () => api.fetchGroupDetail(groupId as number),
    enabled: groupId !== null,
  })
}
