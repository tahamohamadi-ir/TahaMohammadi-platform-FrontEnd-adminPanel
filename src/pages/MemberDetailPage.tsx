import { useEffect, useState } from 'react'
import { DateText } from '@/components/ui/DateText'
import { Link, useParams } from 'react-router-dom'

import {
  Notice,
  SelectField,
  Table,
  TextField,
  TextareaField,
} from '@/components/ui/primitives'
import { EmptyState, LoadingState } from '@/components/ui/states'
import { AdminApiError } from '@/lib/api/auth'
import {
  useAccessCatalog,
  useGrantMemberEntitlement,
  useGroups,
  useMemberEntitlements,
  usePlans,
  useRevokeMemberEntitlement,
} from '@/lib/api/hooks/useAccess'
import type { EntitlementEffect } from '@/lib/api/access'
import {
  useAdjustMemberCredits,
  useMemberWallet,
} from '@/lib/api/hooks/useCredits'
import {
  useAddMemberGroup,
  useAnonymizeMember,
  useEnrollMember,
  useGrantMembership,
  useMember,
  useMemberLearningDetail,
  useRemoveMemberGroup,
  useResendVerification,
  useRevokeMembership,
  useUpdateMember,
  useVerifyMemberManually,
} from '@/lib/api/hooks/useMembers'
import {
  useAdjustMemberPoints,
  useMemberPoints,
} from '@/lib/api/hooks/useRewards'
import type {
  MemberEnrollmentOut,
  MemberState,
  MembershipRole,
} from '@/lib/api/members'
import { useTr } from '@/lib/i18n/copy'

const ROLE_OPTIONS = [
  { value: 'learner', label: 'Learner' },
  { value: 'mentor', label: 'Mentor' },
  { value: 'instructor', label: 'Instructor' },
  { value: 'moderator', label: 'Moderator' },
]

function errorText(caught: unknown, fallback: string): string {
  return caught instanceof AdminApiError ? caught.message : fallback
}

type DetailTab = 'overview' | 'progress' | 'entitlements' | 'wallet' | 'points'

export function MemberDetailPage() {
  const tr = useTr()
  const { id } = useParams()
  const memberId = Number(id)
  const validId = Number.isFinite(memberId) ? memberId : null

  const [tab, setTab] = useState<DetailTab>('overview')

  const member = useMember(validId)
  const update = useUpdateMember(memberId)
  const grant = useGrantMembership(memberId)
  const revoke = useRevokeMembership(memberId)
  const resend = useResendVerification(memberId)
  const verifyManual = useVerifyMemberManually(memberId)
  const anonymize = useAnonymizeMember(memberId)
  const enroll = useEnrollMember(memberId)

  // Extended tabs (loaded lazily when their tab is active or invalidated)
  const learningDetail = useMemberLearningDetail(
    tab === 'progress' ? validId : null,
  )
  const entitlements = useMemberEntitlements(
    tab === 'entitlements' ? validId : null,
  )
  const groups = useGroups()
  const plans = usePlans()
  const grantEnt = useGrantMemberEntitlement(memberId)
  const revokeEnt = useRevokeMemberEntitlement(memberId)
  const addGroup = useAddMemberGroup(memberId)
  const removeGroup = useRemoveMemberGroup(memberId)

  const wallet = useMemberWallet(tab === 'wallet' ? validId : null)
  const adjustCredits = useAdjustMemberCredits(memberId)

  const points = useMemberPoints(tab === 'points' ? validId : null)
  const adjustPoints = useAdjustMemberPoints(memberId)

  const [notes, setNotes] = useState('')
  const [confirmEmail, setConfirmEmail] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Form states for new tabs
  const [manualCourseId, setManualCourseId] = useState('')
  const [entPlanSlug, setEntPlanSlug] = useState('')
  const [entScopeType, setEntScopeType] = useState('course')
  const [entScopeKey, setEntScopeKey] = useState('')
  const [entEffect, setEntEffect] = useState<EntitlementEffect>('allow')
  const [entPickerChoice, setEntPickerChoice] = useState('')
  const accessCatalog = useAccessCatalog()
  const [entQuota, setEntQuota] = useState('')
  const [entDays, setEntDays] = useState('')
  const [entReason, setEntReason] = useState('')
  const [selectedGroupSlug, setSelectedGroupSlug] = useState('')

  const [creditDelta, setCreditDelta] = useState('20')
  const [creditBucket, setCreditBucket] = useState('promo')
  const [creditReason, setCreditReason] = useState('')

  const [pointsDelta, setPointsDelta] = useState('50')
  const [pointsReason, setPointsReason] = useState('')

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>{account.displayName || account.email}</h1>
          <p className="text-muted-foreground" dir="ltr">
            {account.email}
          </p>
        </div>
        {!closed ? (
          <div className="flex flex-wrap gap-2">
            {!account.emailVerified ? (
              <button
                type="button"
                className="admin-button"
                disabled={verifyManual.isPending}
                onClick={() =>
                  void run(
                    () => verifyManual.mutateAsync(),
                    tr('Email verified manually.'),
                    'Could not verify email.',
                  )
                }
              >
                {tr('Verify email manually')}
              </button>
            ) : null}
            <button
              type="button"
              className="admin-button admin-button--secondary"
              onClick={() => setTab('entitlements')}
            >
              + {tr('Grant access')}
            </button>
            <button
              type="button"
              className="admin-button admin-button--secondary"
              onClick={() => setTab('wallet')}
            >
              + {tr('Adjust credits')}
            </button>
          </div>
        ) : null}
      </div>

      {/* 5-Tab Bar */}
      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label="Member sections"
      >
        {(
          [
            ['overview', tr('Overview')],
            ['progress', tr('Progress detail')],
            ['entitlements', tr('Entitlements & groups')],
            ['wallet', tr('Credit wallet')],
            ['points', tr('Points & referrals')],
          ] as const
        ).map(([idKey, label]) => (
          <button
            key={idKey}
            type="button"
            role="tab"
            aria-selected={tab === idKey}
            className={`admin-button ${tab === idKey ? '' : 'admin-button--secondary'}`}
            onClick={() => setTab(idKey)}
          >
            {label}
          </button>
        ))}
      </div>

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

      {tab === 'overview' ? (
        <>
          <section className="admin-panel" aria-labelledby="member-facts">
            <h2 id="member-facts">Account</h2>
            <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground text-sm">State</dt>
                <dd>{account.state}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-sm">
                  Email confirmed
                </dt>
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
                <dt className="text-muted-foreground text-sm">
                  Public profile
                </dt>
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
              <p className="text-muted-foreground text-sm">
                No progress document.
              </p>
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
        </>
      ) : null}

      {tab === 'progress' ? (
        <section className="admin-panel space-y-4">
          <h2>{tr('Progress detail')}</h2>
          <div className="flex flex-wrap items-end gap-3">
            <TextField
              id="enroll-cid"
              label="Manual enroll (Course ID)"
              value={manualCourseId}
              onChange={setManualCourseId}
              placeholder="e.g. 1"
            />
            <button
              type="button"
              className="admin-button"
              disabled={!manualCourseId.trim() || enroll.isPending}
              onClick={() =>
                void run(
                  () => enroll.mutateAsync(Number(manualCourseId)),
                  'Member enrolled in course.',
                  'Could not enroll member.',
                )
              }
            >
              Enroll
            </button>
          </div>
          {learningDetail.isLoading ? (
            <LoadingState label="Loading progress…" />
          ) : null}
          {learningDetail.data?.courses.map((course) => (
            <details key={course.courseId} className="rounded border p-3" open>
              <summary className="cursor-pointer font-medium">
                {course.courseTitle} ({course.locale}) — {course.lessonsDone}/
                {course.lessonsTotal} ({course.percentComplete}%)
              </summary>
              {course.completedLessons.length === 0 ? (
                <p className="text-muted-foreground mt-2 text-sm">
                  No lessons completed yet.
                </p>
              ) : (
                <ul className="mt-2 space-y-1 text-sm">
                  {course.completedLessons.map((ls) => (
                    <li
                      key={ls.lessonId}
                      className="flex justify-between border-b py-1"
                    >
                      <span>{ls.lessonTitle}</span>
                      <span dir="ltr" className="text-muted-foreground">
                        {ls.quizTotal > 0
                          ? `Quiz ${ls.quizCorrect}/${ls.quizTotal}`
                          : 'Done'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </details>
          ))}
        </section>
      ) : null}

      {tab === 'entitlements' ? (
        <section className="admin-panel space-y-4">
          <h2>{tr('Entitlements & groups')}</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <SelectField
              id="ent-plan"
              label="Plan (optional)"
              value={entPlanSlug}
              onChange={setEntPlanSlug}
              options={[
                { value: '', label: 'Custom scope' },
                ...(plans.data?.items ?? []).map((p) => ({
                  value: p.slug,
                  label: p.titleEn,
                })),
              ]}
            />
            {!entPlanSlug ? (
              <>
                <SelectField
                  id="ent-pick"
                  label="Content picker"
                  value={entPickerChoice}
                  onChange={(val) => {
                    setEntPickerChoice(val)
                    const sep = val.indexOf(':')
                    if (sep > 0) {
                      setEntScopeType(val.slice(0, sep))
                      setEntScopeKey(val.slice(sep + 1))
                    }
                  }}
                  options={[
                    {
                      value: '',
                      label: 'Select course/lesson/project/book/article…',
                    },
                    ...(accessCatalog.data?.items ?? []).map((it) => ({
                      value: `${it.targetType}:${it.targetKey}`,
                      label: `[${it.targetType}] ${it.titleFa || it.titleEn}`,
                    })),
                  ]}
                />
                <TextField
                  id="ent-sk"
                  label="Scope key"
                  value={entScopeKey}
                  onChange={setEntScopeKey}
                  placeholder="calculus or course/lesson"
                />
                <SelectField
                  id="ent-effect"
                  label="Effect"
                  value={entEffect}
                  onChange={(v) => setEntEffect(v as EntitlementEffect)}
                  options={[
                    { value: 'allow', label: 'Allow' },
                    { value: 'deny', label: 'Deny (block)' },
                  ]}
                />
              </>
            ) : null}
            <TextField
              id="ent-q"
              label="Quota total (blank=unlimited)"
              value={entQuota}
              onChange={setEntQuota}
            />
            <TextField
              id="ent-d"
              label="Duration days (blank=permanent)"
              value={entDays}
              onChange={setEntDays}
            />
            <TextField
              id="ent-r"
              label={tr('Reason')}
              value={entReason}
              onChange={setEntReason}
            />
          </div>
          <button
            type="button"
            className="admin-button"
            disabled={
              (!entPlanSlug && !entScopeKey.trim()) || grantEnt.isPending
            }
            onClick={() =>
              void run(
                () =>
                  grantEnt.mutateAsync({
                    planSlug: entPlanSlug || undefined,
                    scopeType: entPlanSlug ? undefined : entScopeType,
                    scopeKey: entPlanSlug ? undefined : entScopeKey.trim(),
                    effect: entEffect,
                    quotaTotal: entQuota ? Number(entQuota) : null,
                    durationDays: entDays ? Number(entDays) : null,
                    reason: entReason.trim(),
                  }),
                entEffect === 'deny'
                  ? 'Block rule (deny) saved.'
                  : 'Entitlement granted.',
                'Could not grant entitlement.',
              )
            }
          >
            {tr('Grant access')}
          </button>

          <div className="flex flex-wrap items-end gap-3 border-t pt-4">
            <SelectField
              id="grp-add"
              label="Add to cohort group"
              value={selectedGroupSlug}
              onChange={setSelectedGroupSlug}
              options={[
                { value: '', label: 'Select group…' },
                ...(groups.data?.items ?? []).map((g) => ({
                  value: g.slug,
                  label: g.nameFa,
                })),
              ]}
            />
            <button
              type="button"
              className="admin-button admin-button--secondary"
              disabled={!selectedGroupSlug || addGroup.isPending}
              onClick={() =>
                void run(
                  () => addGroup.mutateAsync({ groupSlug: selectedGroupSlug }),
                  'Added to group.',
                  'Could not add to group.',
                )
              }
            >
              Add to group
            </button>
          </div>

          {entitlements.data?.groups.length ? (
            <div className="flex flex-wrap gap-2">
              {entitlements.data.groups.map((g) => (
                <span
                  key={g.id}
                  className="inline-flex items-center gap-2 rounded border px-2 py-1 text-sm"
                >
                  {g.nameFa}
                  <button
                    type="button"
                    className="text-destructive text-xs underline"
                    onClick={() =>
                      void run(
                        () => removeGroup.mutateAsync(g.id),
                        'Removed from group.',
                        'Could not remove from group.',
                      )
                    }
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          ) : null}

          {entitlements.data ? (
            <Table
              caption="Entitlements"
              rows={entitlements.data.items}
              rowKey={(e) => e.id}
              columns={[
                {
                  key: 'scope',
                  header: 'Scope',
                  render: (e) => (
                    <code dir="ltr">
                      {e.scopeType}:{e.scopeKey}
                    </code>
                  ),
                },
                {
                  key: 'effect',
                  header: 'Effect',
                  render: (e) => (
                    <strong
                      className={
                        (e.effect ?? 'allow') === 'deny'
                          ? 'text-destructive'
                          : 'text-emerald-700'
                      }
                    >
                      {(e.effect ?? 'allow').toUpperCase()}
                    </strong>
                  ),
                },
                {
                  key: 'source',
                  header: 'Owner',
                  render: (e) =>
                    e.groupSlug ? `Group (${e.groupSlug})` : 'Direct',
                },
                {
                  key: 'quota',
                  header: 'Quota',
                  render: (e) =>
                    e.quotaTotal !== null
                      ? `${e.quotaRemaining}/${e.quotaTotal}`
                      : '∞',
                },
                {
                  key: 'active',
                  header: 'Active',
                  render: (e) => (e.isActive ? 'Yes' : 'No'),
                },
                {
                  key: 'exp',
                  header: 'Expires',
                  render: (e) => <DateText value={e.expiresAt} />,
                },
                {
                  key: 'rev',
                  header: '',
                  render: (e) =>
                    e.isActive && e.accountId === memberId ? (
                      <button
                        type="button"
                        className="admin-button admin-button--secondary"
                        onClick={() =>
                          void run(
                            () => revokeEnt.mutateAsync(e.id),
                            'Entitlement revoked.',
                            'Could not revoke.',
                          )
                        }
                      >
                        {tr('Revoke')}
                      </button>
                    ) : null,
                },
              ]}
            />
          ) : null}
        </section>
      ) : null}

      {tab === 'wallet' ? (
        <section className="admin-panel space-y-4">
          <h2>{tr('Credit wallet')}</h2>
          {wallet.data ? (
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded border p-3">
                <div className="text-muted-foreground text-xs">
                  {tr('Available balance')}
                </div>
                <div className="text-2xl font-bold tabular-nums">
                  {wallet.data.wallet.available}
                </div>
              </div>
              <div className="rounded border p-3">
                <div className="text-muted-foreground text-xs">
                  {tr('Reserved')}
                </div>
                <div className="text-xl font-semibold tabular-nums">
                  {wallet.data.wallet.reserved}
                </div>
              </div>
              <div className="rounded border p-3">
                <div className="text-muted-foreground text-xs">
                  Promo / Monthly / Purchased
                </div>
                <div className="text-sm font-medium tabular-nums" dir="ltr">
                  {wallet.data.wallet.promo} / {wallet.data.wallet.monthly} /{' '}
                  {wallet.data.wallet.purchased}
                </div>
              </div>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-4">
            <TextField
              id="cw-delta"
              label="Delta (+/-)"
              value={creditDelta}
              onChange={setCreditDelta}
            />
            <SelectField
              id="cw-bucket"
              label="Bucket (for grants)"
              value={creditBucket}
              onChange={setCreditBucket}
              options={[
                { value: 'promo', label: 'Promo' },
                { value: 'monthly', label: 'Monthly' },
                { value: 'purchased', label: 'Purchased' },
              ]}
            />
            <TextField
              id="cw-reason"
              label={`${tr('Reason')} (required)`}
              value={creditReason}
              onChange={setCreditReason}
            />
            <div className="flex items-end">
              <button
                type="button"
                className="admin-button"
                disabled={!creditReason.trim() || adjustCredits.isPending}
                onClick={() =>
                  void run(
                    () =>
                      adjustCredits.mutateAsync({
                        delta: Number(creditDelta),
                        bucket: creditBucket,
                        reason: creditReason.trim(),
                      }),
                    'Credits adjusted.',
                    'Could not adjust credits.',
                  )
                }
              >
                {tr('Adjust credits')}
              </button>
            </div>
          </div>

          {wallet.data ? (
            <Table
              caption="Member credit ledger"
              rows={wallet.data.entries}
              rowKey={(e) => e.id}
              columns={[
                { key: 'type', header: 'Type', render: (e) => e.entryType },
                { key: 'bucket', header: 'Bucket', render: (e) => e.bucket },
                {
                  key: 'delta',
                  header: 'Delta',
                  render: (e) => (
                    <span dir="ltr">
                      {e.delta >= 0 ? `+${e.delta}` : e.delta}
                    </span>
                  ),
                },
                {
                  key: 'bal',
                  header: 'Balance',
                  render: (e) => e.balanceAfter,
                },
                {
                  key: 'note',
                  header: 'Note',
                  render: (e) => e.note || e.featureKey || '—',
                },
                {
                  key: 'at',
                  header: 'When',
                  render: (e) => <DateText value={e.createdAt} withTime />,
                },
              ]}
            />
          ) : null}
        </section>
      ) : null}

      {tab === 'points' ? (
        <section className="admin-panel space-y-4">
          <h2>{tr('Points & referrals')}</h2>
          {points.data ? (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded border p-3">
                  <div className="text-muted-foreground text-xs">
                    Points balance
                  </div>
                  <div className="text-2xl font-bold tabular-nums">
                    {points.data.wallet.balance}
                  </div>
                </div>
                <div className="rounded border p-3">
                  <div className="text-muted-foreground text-xs">
                    Referral code
                  </div>
                  <code dir="ltr" className="text-lg font-semibold">
                    {points.data.referralCode}
                  </code>
                </div>
                <div className="rounded border p-3">
                  <div className="text-muted-foreground text-xs">
                    Referred by
                  </div>
                  <div className="text-sm">
                    {points.data.referredBy
                      ? points.data.referredBy.email
                      : '—'}
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <TextField
                  id="pt-delta"
                  label="Points delta (+/-)"
                  value={pointsDelta}
                  onChange={setPointsDelta}
                />
                <TextField
                  id="pt-reason"
                  label={`${tr('Reason')} (required)`}
                  value={pointsReason}
                  onChange={setPointsReason}
                />
                <div className="flex items-end">
                  <button
                    type="button"
                    className="admin-button"
                    disabled={!pointsReason.trim() || adjustPoints.isPending}
                    onClick={() =>
                      void run(
                        () =>
                          adjustPoints.mutateAsync({
                            delta: Number(pointsDelta),
                            reason: pointsReason.trim(),
                          }),
                        'Points adjusted.',
                        'Could not adjust points.',
                      )
                    }
                  >
                    {tr('Adjust points')}
                  </button>
                </div>
              </div>

              <Table
                caption="Points ledger"
                rows={points.data.ledger}
                rowKey={(l) => l.id}
                columns={[
                  { key: 'ev', header: 'Event', render: (l) => l.eventType },
                  {
                    key: 'delta',
                    header: 'Delta',
                    render: (l) => (
                      <span dir="ltr">
                        {l.delta >= 0 ? `+${l.delta}` : l.delta}
                      </span>
                    ),
                  },
                  {
                    key: 'bal',
                    header: 'Balance',
                    render: (l) => l.balanceAfter,
                  },
                  { key: 'note', header: 'Note', render: (l) => l.note || '—' },
                  {
                    key: 'at',
                    header: 'When',
                    render: (l) => <DateText value={l.createdAt} withTime />,
                  },
                ]}
              />
            </>
          ) : null}
        </section>
      ) : null}
    </main>
  )
}
