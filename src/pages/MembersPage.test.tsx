/**
 * Member management screens (backend ADR-0012, membership contract §4).
 *
 * What is worth holding here is not the markup but the rules: the list is
 * read-only, and closing an account — which the backend will not undo — cannot
 * be reached by one stray click.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { MemberDetailPage } from '@/pages/MemberDetailPage'
import { MembersPage } from '@/pages/MembersPage'
import * as membersApi from '@/lib/api/members'

const MEMBER = {
  id: 7,
  email: 'reader@example.com',
  displayName: 'Reader',
  handle: null,
  locale: 'fa',
  state: 'active' as const,
  emailVerified: true,
  createdAt: '2026-11-01T10:00:00Z',
  lastSeenAt: '2026-12-01T08:00:00Z',
}

const DETAIL = {
  account: {
    ...MEMBER,
    bio: '',
    timezone: 'Asia/Tehran',
    publicProfile: false,
    marketingOptIn: false,
    consentVersion: '2026-12-03',
    consentedAt: '2026-11-01T10:00:00Z',
    staffNotes: '',
    closedAt: null,
  },
  memberships: [
    {
      area: 'learning' as const,
      role: 'learner' as const,
      state: 'active' as const,
      grantedAt: '2026-11-01T10:00:00Z',
    },
  ],
  enrollments: [
    {
      courseId: 3,
      courseSlug: 'linear-algebra',
      courseTitle: 'Linear algebra',
      locale: 'fa',
      state: 'active' as const,
      source: 'progress',
      lessonsDone: 4,
      lessonsTotal: 10,
      percentComplete: 40,
      enrolledAt: '2026-11-02T10:00:00Z',
      lastActivityAt: '2026-12-01T08:00:00Z',
      completedAt: null,
    },
  ],
  progress: {
    rev: 12,
    updatedAt: '2026-12-01T08:00:00Z',
    lessonsTracked: 6,
    xp: 320,
  },
}

function wrap(ui: React.ReactNode, route = '/members') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path="/members" element={ui} />
          <Route path="/members/:id" element={ui} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('MembersPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(membersApi, 'fetchMemberStats').mockResolvedValue({
      byState: { pending: 1, active: 2, suspended: 0, closed: 0 },
      total: 3,
      newLast7Days: 1,
      activeLearners: 2,
      enrollments: 4,
      coursesCompleted: 1,
    })
  })

  it('lists members with their state', async () => {
    vi.spyOn(membersApi, 'fetchMembers').mockResolvedValue({
      items: [MEMBER],
      page: 1,
      pageSize: 25,
      total: 1,
    })

    wrap(<MembersPage />)

    expect(
      await screen.findByRole('link', { name: 'Reader' }),
    ).toBeInTheDocument()
    expect(screen.getByText('reader@example.com')).toBeInTheDocument()
    // 'Active' is also a stat-card label, so assert the row's own cell.
    expect(screen.getByRole('cell', { name: 'Active' })).toBeInTheDocument()
  })

  it('offers no state change from the list', async () => {
    vi.spyOn(membersApi, 'fetchMembers').mockResolvedValue({
      items: [MEMBER],
      page: 1,
      pageSize: 25,
      total: 1,
    })

    wrap(<MembersPage />)
    await screen.findByRole('link', { name: 'Reader' })

    expect(screen.queryByRole('button', { name: /suspend/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /close/i })).toBeNull()
  })

  it('says so plainly when the list cannot be loaded', async () => {
    vi.spyOn(membersApi, 'fetchMembers').mockRejectedValue(new Error('nope'))

    wrap(<MembersPage />)

    expect(
      await screen.findByText('Members could not be loaded'),
    ).toBeInTheDocument()
  })
})

describe('MemberDetailPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(membersApi, 'fetchMember').mockResolvedValue(DETAIL)
  })

  it('shows the account facts and the projected enrollment', async () => {
    wrap(<MemberDetailPage />, '/members/7')

    expect(
      await screen.findByRole('heading', { name: 'Reader' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Linear algebra (fa)')).toBeInTheDocument()
    expect(screen.getByText('4/10 · 40%')).toBeInTheDocument()
    expect(screen.getByText(/320 XP/)).toBeInTheDocument()
  })

  it('keeps closing an account behind typing the member’s address', async () => {
    const anonymize = vi
      .spyOn(membersApi, 'anonymizeMember')
      .mockResolvedValue()
    wrap(<MemberDetailPage />, '/members/7')
    await screen.findByRole('heading', { name: 'Reader' })

    const button = screen.getByRole('button', { name: 'Close and anonymize' })
    const confirm = screen.getByLabelText(/Type the member’s email address/)
    expect(button).toBeDisabled()

    fireEvent.change(confirm, { target: { value: 'wrong@example.com' } })
    expect(button).toBeDisabled()

    fireEvent.change(confirm, { target: { value: 'reader@example.com' } })
    expect(button).toBeEnabled()

    fireEvent.click(button)
    await waitFor(() => expect(anonymize).toHaveBeenCalledWith(7))
  })

  it('suspends through the state control and reports it', async () => {
    const update = vi
      .spyOn(membersApi, 'updateMember')
      .mockResolvedValue({
        ...DETAIL,
        account: { ...DETAIL.account, state: 'suspended' },
      })
    wrap(<MemberDetailPage />, '/members/7')
    await screen.findByRole('heading', { name: 'Reader' })

    fireEvent.change(screen.getByLabelText('Account state'), {
      target: { value: 'suspended' },
    })

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(7, { state: 'suspended' }),
    )
    expect(
      await screen.findByText('State changed to suspended.'),
    ).toBeInTheDocument()
  })

  it('does not offer closing for an account that is already closed', async () => {
    vi.spyOn(membersApi, 'fetchMember').mockResolvedValue({
      ...DETAIL,
      account: {
        ...DETAIL.account,
        state: 'closed',
        closedAt: '2026-12-02T10:00:00Z',
      },
    })

    wrap(<MemberDetailPage />, '/members/7')
    await screen.findByText('This account is closed')

    expect(
      screen.queryByRole('button', { name: 'Close and anonymize' }),
    ).toBeNull()
  })
})
