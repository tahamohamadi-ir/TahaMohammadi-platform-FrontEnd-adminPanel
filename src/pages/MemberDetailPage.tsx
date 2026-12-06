import { useEffect, useState } from 'react'
import { DateText } from '@/components/ui/DateText'
import { Link, useParams } from 'react-router-dom'

import {
  Notice,
  SelectField,
  Table,
  TextareaField,
} from '@/components/ui/primitives'
import { EmptyState, LoadingState } from '@/components/ui/states'
import { AdminApiError } from '@/lib/api/auth'
import {
  useAnonymizeMember,
  useGrantMembership,
  useMember,
  useResendVerification,
  useRevokeMembership,
  useUpdateMember,
} from '@/lib/api/hooks/useMembers'
import type {
  MemberEnrollmentOut,
  MemberState,
  MembershipRole,
} from '@/lib/api/members'

const ROLE_OPTIONS = [
  { value: 'learner', label: 'Learner' },
  { value: 'mentor', label: 'Mentor' },
  { value: 'instructor', label: 'Instructor' },
  { value: 'moderator', label: 'Moderator' },
]

function errorText(caught: unknown, fallback: string): string {
  return caught instanceof AdminApiError ? caught.message : fallback
}

/**
 * One member: who they are, what they belong to, what they have learned, and
 * the three actions staff can take — suspend or reinstate, change their
 * learning role, and close the account.
 *
 * Closing is irreversible and is deliberately gated behind typing the member's
 * email address: a misfired click here destroys someone's progress, and the
 * backend will not undo it.
 */
export function MemberDetailPage() {
  const { id } = useParams()
  const memberId = Number(id)
  const member = useMember(Number.isFinite(memberId) ? memberId : null)

  const update = useUpdateMember(memberId)
  const grant = useGrantMembership(memberId)
  const revoke = useRevokeMembership(memberId)
  const resend = useResendVerification(memberId)
  const anonymize = useAnonymizeMember(memberId)

  const [notes, setNotes] = useState('')
  const [confirmEmail, setConfirmEmail] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const account = member.data?.account
  useEffect(() => {
    if (account) setNotes(account.staffNotes)
  }, [account])

  if (!Number.isFinite(memberId)) {
    return (
      <main className="page">
        <Notice tone="error" title="Unknown member">
          That address does not name a member.
        </Notice>
      </main>
    )
  }

  if (member.isLoading) {
    return (
      <main className="page">
        <LoadingState label="Loading member…" variant="form" />
      </main>
    )
  }

  if (member.isError || !member.data || !account) {
    return (
      <main className="page">
        <Notice tone="error" title="Member could not be loaded">
          {errorText(member.error, 'Try again in a moment.')}
        </Notice>
        <Link to="/members" className="underline">
          Back to members
        </Link>
      </main>
    )
  }

  const learning = member.data.memberships.find(
    (row) => row.area === 'learning',
  )
  const closed = account.state === 'closed'

  async function run(
    action: () => Promise<unknown>,
    done: string,
    failed: string,
  ) {
    setMessage(null)
    setError(null)
    try {
      await action()
      setMessage(done)
    } catch (caught) {
      setError(errorText(caught, failed))
    }
  }

  const enrollmentColumns = [
    {
      key: 'courseTitle',
      header: 'Course',
      render: (row: MemberEnrollmentOut) =>
        `${row.courseTitle} (${row.locale})`,
    },
    {
      key: 'state',
      header: 'State',
      render: (row: MemberEnrollmentOut) => row.state,
    },
    {
      key: 'progress',
      header: 'Progress',
      render: (row: MemberEnrollmentOut) =>
        `${row.lessonsDone}/${row.lessonsTotal} · ${row.percentComplete}%`,
    },
    {
      key: 'lastActivityAt',
      header: 'Last activity',
      render: (row: MemberEnrollmentOut) => (
        <DateText value={row.lastActivityAt} withTime />
      ),
    },
    {
      key: 'source',
      header: 'Source',
      render: (row: MemberEnrollmentOut) => row.source,
    },
  ]

  return (
    <main className="page">
      <Link to="/members" className="text-muted-foreground text-sm underline">
        ← Members
      </Link>
      <h1>{account.displayName || account.email}</h1>
      <p className="text-muted-foreground" dir="ltr">
        {account.email}
      </p>

      {message ? (
        <Notice tone="success" title="Done">
          {message}
        </Notice>
      ) : null}
      {error ? (
        <Notice tone="error" title="That did not work">
          {error}
        </Notice>
      ) : null}
      {closed ? (
        <Notice tone="warning" title="This account is closed">
          It was anonymized on <DateText value={account.closedAt} withTime />{' '}
          and cannot be changed.
        </Notice>
      ) : null}

      <section className="admin-panel" aria-labelledby="member-facts">
        <h2 id="member-facts">Account</h2>
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground text-sm">State</dt>
            <dd>{account.state}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Email confirmed</dt>
            <dd>{account.emailVerified ? 'Yes' : 'No'}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Handle</dt>
            <dd>{account.handle ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Locale</dt>
            <dd>{account.locale}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Joined</dt>
            <dd>
              <DateText value={account.createdAt} withTime />
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Last seen</dt>
            <dd>
              <DateText value={account.lastSeenAt} withTime />
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Consent</dt>
            <dd>
              {account.consentVersion || '—'} ·{' '}
              <DateText value={account.consentedAt} withTime />
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Public profile</dt>
            <dd>{account.publicProfile ? 'Yes' : 'No'}</dd>
          </div>
        </dl>
      </section>

      <section className="admin-panel" aria-labelledby="member-access">
        <h2 id="member-access">Access</h2>
        <div className="flex flex-wrap items-end gap-4">
          <SelectField
            id="member-state"
            label="Account state"
            description="Suspending ends this member's sessions at once."
            value={account.state}
            onChange={(value) =>
              void run(
                () => update.mutateAsync({ state: value as MemberState }),
                `State changed to ${value}.`,
                'The state could not be changed.',
              )
            }
            options={[
              { value: 'pending', label: 'Pending confirmation' },
              { value: 'active', label: 'Active' },
              { value: 'suspended', label: 'Suspended' },
            ]}
          />
          <SelectField
            id="member-role"
            label="Learning role"
            value={learning?.role ?? ''}
            onChange={(value) =>
              void run(
                () =>
                  grant.mutateAsync({
                    area: 'learning',
                    role: value as MembershipRole,
                  }),
                `Learning role set to ${value}.`,
                'The role could not be changed.',
              )
            }
            options={
              learning
                ? ROLE_OPTIONS
                : [
                    { value: '', label: 'No learning membership' },
                    ...ROLE_OPTIONS,
                  ]
            }
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          {!account.emailVerified && !closed ? (
            <button
              type="button"
              className="admin-button admin-button--secondary"
              disabled={resend.isPending}
              onClick={() =>
                void run(
                  () => resend.mutateAsync(),
                  'The confirmation mail was sent again.',
                  'The mail could not be sent.',
                )
              }
            >
              Re-send confirmation mail
            </button>
          ) : null}
          {learning && !closed ? (
            <button
              type="button"
              className="admin-button admin-button--secondary"
              disabled={revoke.isPending}
              onClick={() =>
                void run(
                  () => revoke.mutateAsync('learning'),
                  'The learning membership was revoked.',
                  'The membership could not be revoked.',
                )
              }
            >
              Revoke learning membership
            </button>
          ) : null}
        </div>
      </section>

      <section className="admin-panel" aria-labelledby="member-learning">
        <h2 id="member-learning">Learning</h2>
        {member.data.progress ? (
          <p className="text-muted-foreground text-sm">
            {member.data.progress.lessonsTracked} lesson(s) tracked ·{' '}
            {member.data.progress.xp} XP · last written{' '}
            <DateText value={member.data.progress.updatedAt} withTime />
          </p>
        ) : (
          <p className="text-muted-foreground text-sm">No progress document.</p>
        )}
        {member.data.enrollments.length === 0 ? (
          <EmptyState title="No course enrollment yet." />
        ) : (
          <Table
            caption="Course enrollments"
            columns={enrollmentColumns}
            rows={member.data.enrollments}
            rowKey={(row) => row.courseId}
          />
        )}
      </section>

      <section className="admin-panel" aria-labelledby="member-notes">
        <h2 id="member-notes">Staff notes</h2>
        <p className="text-muted-foreground text-sm">
          Visible to staff only; the member never sees this.
        </p>
        <TextareaField
          id="member-notes-field"
          label="Notes"
          value={notes}
          onChange={setNotes}
        />
        <button
          type="button"
          className="admin-button"
          disabled={closed || update.isPending}
          onClick={() =>
            void run(
              () => update.mutateAsync({ staffNotes: notes }),
              'Notes saved.',
              'The notes could not be saved.',
            )
          }
        >
          Save notes
        </button>
      </section>

      {!closed ? (
        <section className="admin-panel" aria-labelledby="member-close">
          <h2 id="member-close">Close this account</h2>
          <Notice tone="warning" title="This cannot be undone">
            Closing replaces the email address and name, and deletes the
            progress document. Course enrollment counts stay, attached to an
            account that no longer identifies anybody.
          </Notice>
          <label className="admin-field">
            <span className="admin-field__label">
              Type the member’s email address to confirm
            </span>
            <input
              className="admin-input"
              dir="ltr"
              value={confirmEmail}
              onChange={(event) => setConfirmEmail(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="admin-button"
            disabled={
              confirmEmail.trim() !== account.email || anonymize.isPending
            }
            onClick={() =>
              void run(
                () => anonymize.mutateAsync(),
                'The account is closed and anonymized.',
                'The account could not be closed.',
              )
            }
          >
            Close and anonymize
          </button>
        </section>
      ) : null}
    </main>
  )
}
