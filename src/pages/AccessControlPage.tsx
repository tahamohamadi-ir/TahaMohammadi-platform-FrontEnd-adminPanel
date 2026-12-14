import { useState } from 'react'
import { toast } from 'sonner'

import {
  Notice,
  SelectField,
  Table,
  TextField,
} from '@/components/ui/primitives'
import { EmptyState, LoadingState } from '@/components/ui/states'
import type {
  AccessMode,
  AccessPolicyOut,
  MemberGroupOut,
  TargetType,
} from '@/lib/api/access'
import {
  useAccessPolicies,
  useAccessTree,
  useCreateGroup,
  useDeletePolicy,
  useGrantGroupEntitlement,
  useGroups,
  usePlans,
  useUpsertPolicy,
} from '@/lib/api/hooks/useAccess'
import { useTr } from '@/lib/i18n/copy'

const MODE_OPTIONS: { value: AccessMode; label: string }[] = [
  { value: 'public', label: 'Public (free)' },
  { value: 'authenticated', label: 'Authenticated member' },
  { value: 'entitled', label: 'Entitled / Paid' },
  { value: 'credit_gated', label: 'Credit gated' },
  { value: 'staff_only', label: 'Staff only' },
]

const TARGET_OPTIONS: { value: TargetType; label: string }[] = [
  { value: 'section', label: 'Section' },
  { value: 'course', label: 'Course' },
  { value: 'chapter', label: 'Chapter' },
  { value: 'lesson', label: 'Lesson' },
  { value: 'article', label: 'Article' },
  { value: 'tool', label: 'Tool' },
  { value: 'service', label: 'Service' },
  { value: 'feature', label: 'Feature' },
]

export function AccessControlPage() {
  const tr = useTr()
  const [tab, setTab] = useState<'tree' | 'policies' | 'groups'>('tree')
  const [courseFilter, setCourseFilter] = useState('')
  const tree = useAccessTree(courseFilter || undefined)
  const policies = useAccessPolicies()
  const groups = useGroups()
  const plans = usePlans()

  const upsert = useUpsertPolicy()
  const remove = useDeletePolicy()
  const createGroup = useCreateGroup()

  // New policy form
  const [targetType, setTargetType] = useState<TargetType>('section')
  const [targetKey, setTargetKey] = useState('')
  const [accessMode, setAccessMode] = useState<AccessMode>('entitled')
  const [creditCost, setCreditCost] = useState('')
  const [note, setNote] = useState('')

  // New group form
  const [groupSlug, setGroupSlug] = useState('')
  const [groupFa, setGroupFa] = useState('')
  const [groupEn, setGroupEn] = useState('')

  async function savePolicy(
    tType: string,
    tKey: string,
    mode: AccessMode,
    cost?: number | null,
  ) {
    try {
      await upsert.mutateAsync({
        targetType: tType,
        targetKey: tKey,
        accessMode: mode,
        creditCost: cost ?? null,
        note,
      })
      toast.success(tr('Saved'))
    } catch {
      toast.error('Could not save access policy.')
    }
  }

  async function clearOverride(policy: AccessPolicyOut | null) {
    if (!policy) return
    try {
      await remove.mutateAsync(policy.id)
      toast.success('Override removed (restored inheritance).')
    } catch {
      toast.error('Could not remove override.')
    }
  }

  return (
    <main className="page">
      <h1>{tr('Access & Groups')}</h1>
      <p className="text-muted-foreground max-w-3xl">
        Configure access inheritance across sections, courses, chapters,
        lessons, tools and services, and manage cohort groups.
      </p>

      <div className="flex flex-wrap gap-2" role="tablist">
        {(
          [
            ['tree', 'Course Inheritance Tree'],
            ['policies', 'All Policies & Features'],
            ['groups', 'Cohorts & Groups'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`admin-button ${tab === id ? '' : 'admin-button--secondary'}`}
            onClick={() => setTab(id)}
          >
            {tr(label)}
          </button>
        ))}
      </div>

      {tab === 'tree' ? (
        <section className="admin-panel space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <TextField
              id="tree-course-filter"
              label="Filter by course slug"
              value={courseFilter}
              onChange={setCourseFilter}
              placeholder="e.g. calculus"
            />
          </div>

          {tree.isLoading ? (
            <LoadingState label="Loading access tree…" />
          ) : null}
          {tree.isError ? (
            <Notice tone="error" title="Could not load access tree">
              Check your connection and retry.
            </Notice>
          ) : null}

          {tree.data ? (
            tree.data.courses.length === 0 ? (
              <EmptyState title="No courses found." />
            ) : (
              <div className="space-y-4">
                {tree.data.courses.map((course) => (
                  <div
                    key={course.slug}
                    className="rounded border p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <strong>{course.title}</strong>{' '}
                        <code
                          dir="ltr"
                          className="text-muted-foreground text-xs"
                        >
                          {course.targetKey}
                        </code>
                        <span className="ms-2 rounded bg-muted px-2 py-0.5 text-xs">
                          {course.policy
                            ? tr('Override')
                            : `${tr('Inherited')} (${course.inheritedFrom})`}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Access mode for ${course.title}`}
                          className="admin-input"
                          value={course.effectiveMode}
                          onChange={(e) =>
                            void savePolicy(
                              'course',
                              course.targetKey,
                              e.target.value as AccessMode,
                            )
                          }
                        >
                          {MODE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        {course.policy ? (
                          <button
                            type="button"
                            className="admin-button admin-button--secondary"
                            onClick={() => void clearOverride(course.policy)}
                          >
                            Reset
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {course.chapters.map((chap) => (
                      <div
                        key={chap.targetKey}
                        className="ms-4 border-s ps-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-medium">
                            {chap.title}{' '}
                            <span className="text-muted-foreground text-xs">
                              (
                              {chap.policy
                                ? tr('Override')
                                : `${tr('Inherited')}: ${chap.inheritedFrom}`}
                              )
                            </span>
                          </span>
                          <div className="flex items-center gap-2">
                            <select
                              aria-label={`Access mode for ${chap.title}`}
                              className="admin-input"
                              value={chap.effectiveMode}
                              onChange={(e) =>
                                void savePolicy(
                                  'chapter',
                                  chap.targetKey,
                                  e.target.value as AccessMode,
                                )
                              }
                            >
                              {MODE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            {chap.policy ? (
                              <button
                                type="button"
                                className="admin-button admin-button--secondary"
                                onClick={() => void clearOverride(chap.policy)}
                              >
                                Reset
                              </button>
                            ) : null}
                          </div>
                        </div>

                        {chap.lessons.map((lesson) => (
                          <div
                            key={lesson.targetKey}
                            className="ms-4 flex flex-wrap items-center justify-between gap-2 rounded bg-muted/40 px-3 py-1.5 text-sm"
                          >
                            <span>
                              {lesson.title}{' '}
                              <span className="text-muted-foreground text-xs">
                                (
                                {lesson.policy
                                  ? tr('Override')
                                  : `${tr('Inherited')}: ${lesson.inheritedFrom}`}
                                )
                              </span>
                            </span>
                            <div className="flex items-center gap-2">
                              <select
                                aria-label={`Access mode for ${lesson.title}`}
                                className="admin-input"
                                value={lesson.effectiveMode}
                                onChange={(e) =>
                                  void savePolicy(
                                    'lesson',
                                    lesson.targetKey,
                                    e.target.value as AccessMode,
                                  )
                                }
                              >
                                {MODE_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                              {lesson.policy ? (
                                <button
                                  type="button"
                                  className="admin-button admin-button--secondary"
                                  onClick={() =>
                                    void clearOverride(lesson.policy)
                                  }
                                >
                                  Reset
                                </button>
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )
          ) : null}
        </section>
      ) : null}

      {tab === 'policies' ? (
        <section className="admin-panel space-y-4">
          <h2>Create or Update Policy (Section, Tool, Service, Feature)</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <SelectField
              id="pol-type"
              label="Target type"
              value={targetType}
              onChange={(v) => setTargetType(v as TargetType)}
              options={TARGET_OPTIONS}
            />
            <TextField
              id="pol-key"
              label="Target key"
              value={targetKey}
              onChange={setTargetKey}
              placeholder="e.g. stt.transcribe.hq"
            />
            <SelectField
              id="pol-mode"
              label="Access mode"
              value={accessMode}
              onChange={(v) => setAccessMode(v as AccessMode)}
              options={MODE_OPTIONS}
            />
            <TextField
              id="pol-cost"
              label="Credit cost (optional)"
              value={creditCost}
              onChange={setCreditCost}
              placeholder="e.g. 5"
            />
          </div>
          <TextField
            id="pol-note"
            label="Note"
            value={note}
            onChange={setNote}
          />
          <button
            type="button"
            className="admin-button"
            disabled={!targetKey.trim() || upsert.isPending}
            onClick={() =>
              void savePolicy(
                targetType,
                targetKey.trim(),
                accessMode,
                creditCost ? Number(creditCost) : null,
              )
            }
          >
            {tr('Save')}
          </button>

          {policies.data ? (
            <Table
              caption="Active access policies"
              rows={policies.data.items}
              rowKey={(r) => r.id}
              columns={[
                {
                  key: 'target',
                  header: 'Target',
                  render: (r) => (
                    <code dir="ltr">
                      {r.targetType}:{r.targetKey}
                    </code>
                  ),
                },
                { key: 'mode', header: 'Mode', render: (r) => r.accessMode },
                {
                  key: 'cost',
                  header: 'Credit cost',
                  render: (r) => r.creditCost ?? '—',
                },
                { key: 'note', header: 'Note', render: (r) => r.note || '—' },
                {
                  key: 'actions',
                  header: '',
                  render: (r) => (
                    <button
                      type="button"
                      className="admin-button admin-button--secondary"
                      onClick={() => void clearOverride(r)}
                    >
                      {tr('Delete')}
                    </button>
                  ),
                },
              ]}
            />
          ) : null}
        </section>
      ) : null}

      {tab === 'groups' ? (
        <section className="admin-panel space-y-4">
          <h2>Create Cohort / Member Group</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <TextField
              id="grp-slug"
              label="Slug"
              value={groupSlug}
              onChange={setGroupSlug}
              placeholder="la-fall-1405"
            />
            <TextField
              id="grp-fa"
              label="Name (FA)"
              value={groupFa}
              onChange={setGroupFa}
            />
            <TextField
              id="grp-en"
              label="Name (EN)"
              value={groupEn}
              onChange={setGroupEn}
            />
          </div>
          <button
            type="button"
            className="admin-button"
            disabled={
              !groupSlug.trim() || !groupFa.trim() || createGroup.isPending
            }
            onClick={async () => {
              await createGroup.mutateAsync({
                slug: groupSlug.trim(),
                nameFa: groupFa.trim(),
                nameEn: groupEn.trim(),
              })
              setGroupSlug('')
              setGroupFa('')
              setGroupEn('')
              toast.success(tr('Saved'))
            }}
          >
            {tr('Create')}
          </button>

          {groups.data?.items.map((g) => (
            <GroupCard key={g.id} group={g} plans={plans.data?.items ?? []} />
          ))}
        </section>
      ) : null}
    </main>
  )
}

function GroupCard({
  group,
  plans,
}: {
  group: MemberGroupOut
  plans: { slug: string; titleEn: string }[]
}) {
  const tr = useTr()
  const grant = useGrantGroupEntitlement(group.id)
  const [planSlug, setPlanSlug] = useState('')
  const [scopeType, setScopeType] = useState('course')
  const [scopeKey, setScopeKey] = useState('')
  const [days, setDays] = useState('')

  return (
    <div className="rounded border p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <strong>{group.nameFa}</strong> ({group.nameEn || group.slug}) ·{' '}
          <span className="text-muted-foreground text-sm">
            {group.memberCount} member(s)
          </span>
        </div>
        <code dir="ltr" className="text-xs">
          {group.slug}
        </code>
      </div>
      <div className="grid gap-2 sm:grid-cols-4">
        <SelectField
          id={`grp-plan-${group.id}`}
          label="Plan (optional)"
          value={planSlug}
          onChange={setPlanSlug}
          options={[
            { value: '', label: 'Custom scope' },
            ...plans.map((p) => ({ value: p.slug, label: p.titleEn })),
          ]}
        />
        {!planSlug ? (
          <>
            <TextField
              id={`grp-st-${group.id}`}
              label="Scope type"
              value={scopeType}
              onChange={setScopeType}
            />
            <TextField
              id={`grp-sk-${group.id}`}
              label="Scope key"
              value={scopeKey}
              onChange={setScopeKey}
              placeholder="e.g. calculus"
            />
          </>
        ) : null}
        <TextField
          id={`grp-days-${group.id}`}
          label="Duration days"
          value={days}
          onChange={setDays}
          placeholder="Permanent"
        />
      </div>
      <button
        type="button"
        className="admin-button admin-button--secondary"
        disabled={(!planSlug && !scopeKey.trim()) || grant.isPending}
        onClick={async () => {
          await grant.mutateAsync({
            planSlug: planSlug || undefined,
            scopeType: planSlug ? undefined : scopeType,
            scopeKey: planSlug ? undefined : scopeKey.trim(),
            durationDays: days ? Number(days) : null,
            reason: `Group ${group.slug}`,
          })
          setScopeKey('')
          toast.success(tr('Saved'))
        }}
      >
        {tr('Grant access')}
      </button>
    </div>
  )
}
