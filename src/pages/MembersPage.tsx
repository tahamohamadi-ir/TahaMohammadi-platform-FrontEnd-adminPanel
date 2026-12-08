import { useState } from 'react'
import { useTr } from '@/lib/i18n/copy'
import { DateText } from '@/components/ui/DateText'
import { Link } from 'react-router-dom'

import {
  Notice,
  SelectField,
  Table,
  TextField,
} from '@/components/ui/primitives'
import { EmptyState, LoadingState } from '@/components/ui/states'
import { AdminApiError } from '@/lib/api/auth'
import { useMemberStats, useMembers } from '@/lib/api/hooks/useMembers'
import type { MemberRow, MemberState, MembershipRole } from '@/lib/api/members'

const PAGE_SIZE = 25

const STATE_LABEL: Record<MemberState, string> = {
  pending: 'Pending confirmation',
  active: 'Active',
  suspended: 'Suspended',
  closed: 'Closed',
}

function StatCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="admin-panel min-w-36 flex-1">
      <p className="text-muted-foreground text-sm">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  )
}

/**
 * Member management list (backend ADR-0012, membership contract §4).
 *
 * Read-only on this screen on purpose: suspending, granting a role or closing
 * an account all happen on one member's own page, where the consequence is in
 * front of the person doing it, rather than behind a row action in a list.
 */
export function MembersPage() {
  const tr = useTr()
  const [query, setQuery] = useState('')
  const [state, setState] = useState<MemberState | ''>('')
  const [role, setRole] = useState<MembershipRole | ''>('')
  const [page, setPage] = useState(1)

  const filters = { q: query, state, role, page, pageSize: PAGE_SIZE }
  const members = useMembers(filters)
  const stats = useMemberStats()

  const total = members.data?.total ?? 0
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const columns = [
    {
      key: 'email',
      header: tr('Member'),
      render: (row: MemberRow) => (
        <Link to={`/members/${row.id}`} className="font-medium underline">
          {row.displayName || row.email}
        </Link>
      ),
    },
    {
      key: 'address',
      header: tr('Email'),
      render: (row: MemberRow) => (
        <span dir="ltr" className="text-muted-foreground">
          {row.email}
        </span>
      ),
    },
    {
      key: 'state',
      header: tr('State'),
      render: (row: MemberRow) => (
        <span>
          {tr(STATE_LABEL[row.state])}
          {row.state === 'pending' && !row.emailVerified
            ? ' · unconfirmed'
            : ''}
        </span>
      ),
    },
    {
      key: 'locale',
      header: tr('Locale'),
      render: (row: MemberRow) => row.locale,
    },
    {
      key: 'createdAt',
      header: tr('Joined'),
      render: (row: MemberRow) => <DateText value={row.createdAt} />,
    },
    {
      key: 'lastSeenAt',
      header: tr('Last seen'),
      render: (row: MemberRow) => <DateText value={row.lastSeenAt} />,
    },
  ]

  function changeFilter(apply: () => void) {
    apply()
    setPage(1)
  }

  return (
    <main className="page">
      <h1>{tr('Members')}</h1>
      <p className="text-muted-foreground max-w-3xl">
        {tr(
          'People with a learning account. Reading the lessons needs no account, so this list is everyone who chose to keep their progress on the server.',
        )}
      </p>

      {stats.data ? (
        <section
          className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3"
          aria-label="Member counts"
        >
          <StatCard label={tr('Members')} value={stats.data.total} />
          <StatCard
            label={tr('Active')}
            value={stats.data.byState.active ?? 0}
          />
          <StatCard
            label={tr('Unconfirmed')}
            value={stats.data.byState.pending ?? 0}
          />
          <StatCard
            label={tr('Suspended')}
            value={stats.data.byState.suspended ?? 0}
          />
          <StatCard
            label={tr('New this week')}
            value={stats.data.newLast7Days}
          />
          <StatCard
            label={tr('Active learners')}
            value={stats.data.activeLearners}
          />
          <StatCard label={tr('Enrollments')} value={stats.data.enrollments} />
          <StatCard
            label={tr('Courses finished')}
            value={stats.data.coursesCompleted}
          />
        </section>
      ) : null}

      <section className="admin-panel flex flex-wrap items-end gap-4">
        <TextField
          id="member-search"
          label={tr('Search')}
          description={tr('Email address, display name or handle.')}
          value={query}
          onChange={(value) => changeFilter(() => setQuery(value))}
        />
        <SelectField
          id="member-state"
          label={tr('State')}
          value={state}
          onChange={(value) =>
            changeFilter(() => setState(value as MemberState | ''))
          }
          options={[
            { value: '', label: tr('Any state') },
            { value: 'pending', label: STATE_LABEL.pending },
            { value: 'active', label: STATE_LABEL.active },
            { value: 'suspended', label: STATE_LABEL.suspended },
            { value: 'closed', label: STATE_LABEL.closed },
          ]}
        />
        <SelectField
          id="member-role"
          label={tr('Learning role')}
          value={role}
          onChange={(value) =>
            changeFilter(() => setRole(value as MembershipRole | ''))
          }
          options={[
            { value: '', label: tr('Any role') },
            { value: 'learner', label: tr('Learner') },
            { value: 'mentor', label: tr('Mentor') },
            { value: 'instructor', label: tr('Instructor') },
            { value: 'moderator', label: tr('Moderator') },
          ]}
        />
      </section>

      {members.isError ? (
        <Notice tone="error" title={tr('Members could not be loaded')}>
          {members.error instanceof AdminApiError
            ? members.error.message
            : tr('Try again in a moment.')}
        </Notice>
      ) : null}

      {members.isLoading ? (
        <LoadingState label="Loading members…" variant="table" />
      ) : null}

      {members.data ? (
        members.data.items.length === 0 ? (
          query || state || role ? (
            <EmptyState title={tr('No member matches these filters.')} />
          ) : (
            <EmptyState
              title={tr('No one has created a learning account yet.')}
              description={tr(
                'Accounts appear here once a reader chooses to keep their progress.',
              )}
            />
          )
        ) : (
          <>
            <Table
              caption={`Members (${total})`}
              columns={columns}
              rows={members.data.items}
              rowKey={(row) => row.id}
            />
            {lastPage > 1 ? (
              <nav className="flex items-center gap-3" aria-label="Pagination">
                <button
                  type="button"
                  className="admin-button"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  {tr('Previous')}
                </button>
                <span className="text-muted-foreground text-sm tabular-nums">
                  Page {page} of {lastPage}
                </span>
                <button
                  type="button"
                  className="admin-button"
                  disabled={page >= lastPage}
                  onClick={() =>
                    setPage((current) => Math.min(lastPage, current + 1))
                  }
                >
                  {tr('Next')}
                </button>
              </nav>
            ) : null}
          </>
        )
      ) : null}
    </main>
  )
}
