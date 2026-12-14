/** Query hooks for member management (backend ADR-0012). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  addMemberGroup,
  anonymizeMember,
  enrollMember,
  fetchCourseEnrollments,
  fetchMember,
  fetchMemberLearningDetail,
  fetchMemberStats,
  fetchMembers,
  grantMembership,
  removeMemberGroup,
  resendVerification,
  revokeMembership,
  updateMember,
  verifyMemberManually,
  type MemberFilters,
  type MemberState,
  type MembershipArea,
  type MembershipRole,
  type MembershipState,
} from '@/lib/api/members'

export function useMembers(filters: MemberFilters) {
  return useQuery({
    queryKey: ['members', filters] as const,
    queryFn: () => fetchMembers(filters),
    placeholderData: (previous) => previous,
  })
}

export function useMemberStats() {
  return useQuery({
    queryKey: ['members', 'stats'] as const,
    queryFn: fetchMemberStats,
  })
}

export function useMember(id: number | null) {
  return useQuery({
    queryKey: ['members', 'detail', id] as const,
    queryFn: () => fetchMember(id as number),
    enabled: id !== null,
  })
}

export function useCourseEnrollments(courseId: number | null) {
  return useQuery({
    queryKey: ['members', 'course-enrollments', courseId] as const,
    queryFn: () => fetchCourseEnrollments(courseId as number),
    enabled: courseId !== null,
  })
}

/**
 * Every member mutation invalidates the whole `members` tree: a state change
 * moves a row between filters and changes the counts, so refreshing one cached
 * list would leave the others showing a member that is no longer there.
 */
function useInvalidateMembers() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['members'] })
  }
}

export function useUpdateMember(id: number) {
  const invalidate = useInvalidateMembers()
  return useMutation({
    mutationFn: (payload: {
      state?: MemberState
      staffNotes?: string
      displayName?: string
    }) => updateMember(id, payload),
    onSuccess: invalidate,
  })
}

export function useGrantMembership(id: number) {
  const invalidate = useInvalidateMembers()
  return useMutation({
    mutationFn: (payload: {
      area: MembershipArea
      role: MembershipRole
      state?: MembershipState
    }) => grantMembership(id, payload),
    onSuccess: invalidate,
  })
}

export function useRevokeMembership(id: number) {
  const invalidate = useInvalidateMembers()
  return useMutation({
    mutationFn: (area: MembershipArea) => revokeMembership(id, area),
    onSuccess: invalidate,
  })
}

export function useResendVerification(id: number) {
  return useMutation({ mutationFn: () => resendVerification(id) })
}

export function useAnonymizeMember(id: number) {
  const invalidate = useInvalidateMembers()
  return useMutation({
    mutationFn: () => anonymizeMember(id),
    onSuccess: invalidate,
  })
}

export function useEnrollMember(id: number) {
  const invalidate = useInvalidateMembers()
  return useMutation({
    mutationFn: (courseId: number) => enrollMember(id, courseId),
    onSuccess: invalidate,
  })
}

export function useVerifyMemberManually(id: number) {
  const invalidate = useInvalidateMembers()
  return useMutation({
    mutationFn: () => verifyMemberManually(id),
    onSuccess: invalidate,
  })
}

export function useMemberLearningDetail(id: number | null) {
  return useQuery({
    queryKey: ['members', 'learning-detail', id] as const,
    queryFn: () => fetchMemberLearningDetail(id as number),
    enabled: id !== null,
  })
}

export function useAddMemberGroup(id: number) {
  const invalidate = useInvalidateMembers()
  return useMutation({
    mutationFn: (payload: {
      groupId?: number
      groupSlug?: string
      role?: string
    }) => addMemberGroup(id, payload),
    onSuccess: invalidate,
  })
}

export function useRemoveMemberGroup(id: number) {
  const invalidate = useInvalidateMembers()
  return useMutation({
    mutationFn: (groupId: number) => removeMemberGroup(id, groupId),
    onSuccess: invalidate,
  })
}
