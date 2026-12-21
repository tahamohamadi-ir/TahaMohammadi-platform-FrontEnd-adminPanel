import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import {
  Notice,
  SelectField,
  Table,
  TextField,
} from '@/components/ui/primitives'
import { EmptyState, LoadingState } from '@/components/ui/states'
import type {
  AccessCatalogItemOut,
  AccessMode,
  AccessPolicyOut,
  DeniedVisibility,
  EntitlementEffect,
  MemberGroupOut,
  PreviewMode,
  TargetType,
} from '@/lib/api/access'
import {
  useAccessCatalog,
  useAccessItemDetail,
  useAccessPolicies,
  useAccessTree,
  useBulkEntitlements,
  useBulkUpsertPolicy,
  useCreateGroup,
  useDeletePolicy,
  useGrantGroupEntitlement,
  useGroupDetail,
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

const VISIBILITY_OPTIONS: { value: DeniedVisibility; label: string }[] = [
  { value: 'show_locked', label: 'Show locked in lists' },
  { value: 'hide', label: 'Hide completely (404)' },
]

const PREVIEW_OPTIONS: { value: PreviewMode; label: string }[] = [
  { value: 'summary', label: 'Summary only' },
  { value: 'first_n_blocks', label: 'First N blocks' },
  { value: 'none', label: 'No preview' },
]

const TARGET_OPTIONS: { value: TargetType; label: string }[] = [
  { value: 'section', label: 'Section' },
  { value: 'course', label: 'Course' },
  { value: 'chapter', label: 'Chapter' },
  { value: 'lesson', label: 'Lesson' },
  { value: 'project', label: 'Project' },
  { value: 'book', label: 'Book' },
  { value: 'article', label: 'Article' },
  { value: 'tool', label: 'Tool' },
  { value: 'service', label: 'Service' },
  { value: 'feature', label: 'Feature' },
]

const CATALOG_TYPE_OPTIONS = [
  { value: '', label: 'All types' },
  { value: 'course', label: 'Courses' },
  { value: 'chapter', label: 'Chapters' },
  { value: 'lesson', label: 'Lessons' },
  { value: 'project', label: 'Projects' },
  { value: 'book', label: 'Books' },
  { value: 'article', label: 'Articles' },
]

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All visibility' },
  { value: 'public', label: 'Public' },
  { value: 'locked', label: 'Locked (shown)' },
  { value: 'hidden', label: 'Hidden (404)' },
]

function itemId(item: Pick<AccessCatalogItemOut, 'targetType' | 'targetKey'>) {
  return `${item.targetType}:${item.targetKey}`
}

export function AccessControlPage() {
  const tr = useTr()
  const [tab, setTab] = useState<'catalog' | 'tree' | 'policies' | 'groups'>(
    'catalog',
  )
  const [courseFilter, setCourseFilter] = useState('')

  // Catalog filters & selection
  const [catalogType, setCatalogType] = useState('')
  const [catalogSearch, setCatalogSearch] = useState('')
  const [catalogStatus, setCatalogStatus] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [inspectedTarget, setInspectedTarget] = useState<{
    targetType: string
    targetKey: string
  } | null>(null)

  // Bulk action controls
  const [bulkMode, setBulkMode] = useState<AccessMode>('entitled')
  const [bulkVisibility, setBulkVisibility] =
    useState<DeniedVisibility>('show_locked')
  const [bulkPreview, setBulkPreview] = useState<PreviewMode>('summary')
  const [bulkPreviewBlocks, setBulkPreviewBlocks] = useState('2')
  const [bulkGroupId, setBulkGroupId] = useState('')
  const [bulkAccountId, setBulkAccountId] = useState('')
  const [bulkEffect, setBulkEffect] = useState<EntitlementEffect>('allow')

  const catalog = useAccessCatalog({
    type: catalogType || undefined,
    q: catalogSearch.trim() || undefined,
  })
  const tree = useAccessTree(courseFilter || undefined)
  const policies = useAccessPolicies()
  const groups = useGroups()
  const plans = usePlans()

  const upsert = useUpsertPolicy()
  const bulkPolicy = useBulkUpsertPolicy()
  const bulkEnt = useBulkEntitlements()
  const remove = useDeletePolicy()
  const createGroup = useCreateGroup()

  // New policy form
  const [targetType, setTargetType] = useState<TargetType>('project')
  const [targetKey, setTargetKey] = useState('')
  const [accessMode, setAccessMode] = useState<AccessMode>('entitled')
  const [deniedVisibility, setDeniedVisibility] =
    useState<DeniedVisibility>('show_locked')
  const [previewMode, setPreviewMode] = useState<PreviewMode>('summary')
  const [previewBlocks, setPreviewBlocks] = useState('2')
  const [creditCost, setCreditCost] = useState('')
  const [note, setNote] = useState('')

  // New group form
  const [groupSlug, setGroupSlug] = useState('')
  const [groupFa, setGroupFa] = useState('')
  const [groupEn, setGroupEn] = useState('')

  const visibleCatalog = useMemo(() => {
    const rows = catalog.data?.items ?? []
    if (!catalogStatus) return rows
    return rows.filter((row) => {
      if (catalogStatus === 'public')
        return row.effectiveAccessMode === 'public'
      if (catalogStatus === 'hidden')
        return (
          row.effectiveAccessMode !== 'public' &&
          row.effectiveDeniedVisibility === 'hide'
        )
      return (
        row.effectiveAccessMode !== 'public' &&
        row.effectiveDeniedVisibility !== 'hide'
      )
    })
  }, [catalog.data, catalogStatus])

  const selectedTargets = useMemo(() => {
    const set = new Set(selectedIds)
    return visibleCatalog
      .filter((row) => set.has(itemId(row)))
      .map((row) => ({ targetType: row.targetType, targetKey: row.targetKey }))
  }, [visibleCatalog, selectedIds])

  const allSelected =
    visibleCatalog.length > 0 &&
    visibleCatalog.every((row) => selectedIds.includes(itemId(row)))

  function toggleRow(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  function toggleAll() {
    if (allSelected) {
      setSelectedIds([])
    } else {
      setSelectedIds(visibleCatalog.map(itemId))
    }
  }

  async function savePolicy(
    tType: string,
    tKey: string,
    mode: AccessMode,
    cost?: number | null,
    vis?: DeniedVisibility,
    prev?: PreviewMode,
    blocks?: number,
  ) {
    try {
      await upsert.mutateAsync({
        targetType: tType,
        targetKey: tKey,
        accessMode: mode,
        deniedVisibility: vis,
        previewMode: prev,
        previewBlocks: blocks,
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

  async function runBulkPolicy() {
    if (!selectedTargets.length) return
    try {
      const res = await bulkPolicy.mutateAsync({
        targets: selectedTargets,
        accessMode: bulkMode,
        deniedVisibility: bulkVisibility,
        previewMode: bulkPreview,
        previewBlocks: Math.min(
          20,
          Math.max(1, Number(bulkPreviewBlocks) || 2),
        ),
      })
      toast.success(`Updated ${res.count} items.`)
    } catch {
      toast.error('Could not apply bulk policy.')
    }
  }

  async function runBulkEntitlement(action: 'grant' | 'revoke') {
    if (!selectedTargets.length) return
    const groupIds =
      bulkGroupId && Number.isFinite(Number(bulkGroupId))
        ? [Number(bulkGroupId)]
        : []
    const accountIds =
      bulkAccountId.trim() && Number.isFinite(Number(bulkAccountId))
        ? [Number(bulkAccountId)]
        : []
    if (!groupIds.length && !accountIds.length) {
      toast.error('Select a group or enter a member ID.')
      return
    }
    try {
      const res = await bulkEnt.mutateAsync({
        action,
        effect: bulkEffect,
        groupIds,
        accountIds,
        targets: selectedTargets,
        reason: `Bulk ${action} (${bulkEffect})`,
      })
      toast.success(
        action === 'grant'
          ? `Created ${res.created}, skipped ${res.skipped}.`
          : `Revoked ${res.revoked}.`,
      )
    } catch {
      toast.error('Could not run bulk entitlement action.')
    }
  }

  return (
    <main className="page">
      <h1>{tr('Access & Groups')}</h1>
      <p className="text-muted-foreground max-w-3xl">
        Manage per-user and per-group access across courses, lessons, projects,
        books, and articles. Choose whether restricted items appear locked or
        stay completely hidden (404), and override parent group grants with
        explicit user denials.
      </p>

      <div className="flex flex-wrap gap-2" role="tablist">
        {(
          [
            ['catalog', 'Content Catalog & Bulk'],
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

      {tab === 'catalog' ? (
        <section className="admin-panel space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <SelectField
              id="cat-type"
              label="Content type"
              value={catalogType}
              onChange={(v) => {
                setCatalogType(v)
                setSelectedIds([])
              }}
              options={CATALOG_TYPE_OPTIONS}
            />
            <SelectField
              id="cat-status"
              label="Visibility"
              value={catalogStatus}
              onChange={setCatalogStatus}
              options={STATUS_FILTER_OPTIONS}
            />
            <TextField
              id="cat-search"
              label="Search title or slug"
              value={catalogSearch}
              onChange={setCatalogSearch}
              placeholder="e.g. calculus, watch8…"
            />
          </div>

          {selectedTargets.length > 0 ? (
            <div className="rounded border bg-muted/40 p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <strong>{selectedTargets.length} selected</strong>
                <button
                  type="button"
                  className="text-muted-foreground text-xs underline"
                  onClick={() => setSelectedIds([])}
                >
                  Clear selection
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-5">
                <SelectField
                  id="bulk-mode"
                  label="Access mode"
                  value={bulkMode}
                  onChange={(v) => setBulkMode(v as AccessMode)}
                  options={MODE_OPTIONS}
                />
                <SelectField
                  id="bulk-vis"
                  label="When denied"
                  value={bulkVisibility}
                  onChange={(v) => setBulkVisibility(v as DeniedVisibility)}
                  options={VISIBILITY_OPTIONS}
                />
                <SelectField
                  id="bulk-prev"
                  label="Preview"
                  value={bulkPreview}
                  onChange={(v) => setBulkPreview(v as PreviewMode)}
                  options={PREVIEW_OPTIONS}
                />
                <TextField
                  id="bulk-blocks"
                  label="Blocks"
                  value={bulkPreviewBlocks}
                  onChange={setBulkPreviewBlocks}
                />
                <div className="flex items-end">
                  <button
                    type="button"
                    className="admin-button w-full"
                    disabled={bulkPolicy.isPending}
                    onClick={() => void runBulkPolicy()}
                  >
                    Apply policy ({selectedTargets.length})
                  </button>
                </div>
              </div>
              <div className="grid gap-2 border-t pt-2 sm:grid-cols-5">
                <SelectField
                  id="bulk-grp"
                  label="Group"
                  value={bulkGroupId}
                  onChange={setBulkGroupId}
                  options={[
                    { value: '', label: 'None' },
                    ...(groups.data?.items ?? []).map((g) => ({
                      value: String(g.id),
                      label: g.nameFa || g.nameEn || g.slug,
                    })),
                  ]}
                />
                <TextField
                  id="bulk-acct"
                  label="Member ID (optional)"
                  value={bulkAccountId}
                  onChange={setBulkAccountId}
                  placeholder="e.g. 5"
                />
                <SelectField
                  id="bulk-effect"
                  label="Effect"
                  value={bulkEffect}
                  onChange={(v) => setBulkEffect(v as EntitlementEffect)}
                  options={[
                    { value: 'allow', label: 'Allow' },
                    { value: 'deny', label: 'Deny (block)' },
                  ]}
                />
                <div className="flex items-end">
                  <button
                    type="button"
                    className="admin-button admin-button--secondary w-full"
                    disabled={bulkEnt.isPending}
                    onClick={() => void runBulkEntitlement('grant')}
                  >
                    Grant {bulkEffect}
                  </button>
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    className="admin-button admin-button--secondary w-full"
                    disabled={bulkEnt.isPending}
                    onClick={() => void runBulkEntitlement('revoke')}
                  >
                    Revoke
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {catalog.isLoading ? (
            <LoadingState label="Loading access catalog…" />
          ) : null}
          {catalog.isError ? (
            <Notice tone="error" title="Could not load access catalog">
              Check your connection and retry.
            </Notice>
          ) : null}

          {catalog.data ? (
            visibleCatalog.length === 0 ? (
              <EmptyState title="No matching content items." />
            ) : (
              <div className="space-y-3">
                <label className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                  />
                  Select all visible ({visibleCatalog.length})
                </label>
                <Table
                  caption="Content access catalog"
                  rows={visibleCatalog}
                  rowKey={itemId}
                  columns={[
                    {
                      key: 'sel',
                      header: '',
                      render: (row) => (
                        <input
                          type="checkbox"
                          aria-label={`Select ${row.targetType}:${row.targetKey}`}
                          checked={selectedIds.includes(itemId(row))}
                          onChange={() => toggleRow(itemId(row))}
                        />
                      ),
                    },
                    {
                      key: 'item',
                      header: 'Item',
                      render: (row) => (
                        <div>
                          <div className="font-medium">
                            {row.titleFa || row.titleEn}
                          </div>
                          <code
                            dir="ltr"
                            className="text-muted-foreground text-xs"
                          >
                            {row.targetType}:{row.targetKey}
                          </code>
                        </div>
                      ),
                    },
                    {
                      key: 'status',
                      header: 'Effective rule',
                      render: (row) => {
                        const label =
                          row.effectiveAccessMode === 'public'
                            ? 'Public'
                            : row.effectiveDeniedVisibility === 'hide'
                              ? 'Hidden (404)'
                              : `Locked (${row.effectivePreviewMode})`
                        return (
                          <span className="text-xs">
                            <strong>{label}</strong>
                            <span className="text-muted-foreground block">
                              {row.directPolicy
                                ? 'Direct'
                                : `Inherited: ${row.inheritedFrom}`}
                            </span>
                          </span>
                        )
                      },
                    },
                    {
                      key: 'grants',
                      header: 'Grants',
                      render: (row) => (
                        <span className="text-xs">
                          +{row.allowCount} / -{row.denyCount}
                        </span>
                      ),
                    },
                    {
                      key: 'actions',
                      header: '',
                      render: (row) => (
                        <button
                          type="button"
                          className="admin-button admin-button--secondary"
                          onClick={() =>
                            setInspectedTarget({
                              targetType: row.targetType,
                              targetKey: row.targetKey,
                            })
                          }
                        >
                          Manage
                        </button>
                      ),
                    },
                  ]}
                />
              </div>
            )
          ) : null}

          {inspectedTarget ? (
            <ItemAccessInspector
              targetType={inspectedTarget.targetType}
              targetKey={inspectedTarget.targetKey}
              groups={groups.data?.items ?? []}
              onClose={() => setInspectedTarget(null)}
            />
          ) : null}
        </section>
      ) : null}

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
                              <button
                                type="button"
                                className="admin-button admin-button--secondary"
                                onClick={() =>
                                  setInspectedTarget({
                                    targetType: 'lesson',
                                    targetKey: lesson.targetKey,
                                  })
                                }
                              >
                                Users
                              </button>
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
          <h2>Create or Update Policy</h2>
          <div className="grid gap-3 sm:grid-cols-3">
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
              placeholder="e.g. my-project or course/lesson"
            />
            <SelectField
              id="pol-mode"
              label="Access mode"
              value={accessMode}
              onChange={(v) => setAccessMode(v as AccessMode)}
              options={MODE_OPTIONS}
            />
            <SelectField
              id="pol-vis"
              label="When denied"
              value={deniedVisibility}
              onChange={(v) => setDeniedVisibility(v as DeniedVisibility)}
              options={VISIBILITY_OPTIONS}
            />
            <SelectField
              id="pol-prev"
              label="Preview mode"
              value={previewMode}
              onChange={(v) => setPreviewMode(v as PreviewMode)}
              options={PREVIEW_OPTIONS}
            />
            <TextField
              id="pol-blocks"
              label="Preview blocks (1–20)"
              value={previewBlocks}
              onChange={setPreviewBlocks}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              id="pol-cost"
              label="Credit cost (optional)"
              value={creditCost}
              onChange={setCreditCost}
              placeholder="e.g. 5"
            />
            <TextField
              id="pol-note"
              label="Note"
              value={note}
              onChange={setNote}
            />
          </div>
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
                deniedVisibility,
                previewMode,
                Math.min(20, Math.max(1, Number(previewBlocks) || 2)),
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
                  key: 'vis',
                  header: 'When denied',
                  render: (r) => r.deniedVisibility ?? 'show_locked',
                },
                {
                  key: 'prev',
                  header: 'Preview',
                  render: (r) =>
                    r.previewMode === 'first_n_blocks'
                      ? `first ${r.previewBlocks ?? 2} blocks`
                      : r.previewMode,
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
            <GroupCard
              key={g.id}
              group={g}
              plans={plans.data?.items ?? []}
              catalogItems={catalog.data?.items ?? []}
            />
          ))}
        </section>
      ) : null}
    </main>
  )
}

function ItemAccessInspector({
  targetType,
  targetKey,
  groups,
  onClose,
}: {
  targetType: string
  targetKey: string
  groups: MemberGroupOut[]
  onClose: () => void
}) {
  const tr = useTr()
  const detail = useAccessItemDetail(targetType, targetKey)
  const upsert = useUpsertPolicy()
  const bulkEnt = useBulkEntitlements()
  const [ownerType, setOwnerType] = useState<'group' | 'account'>('group')
  const [groupId, setGroupId] = useState('')
  const [accountId, setAccountId] = useState('')
  const [effect, setEffect] = useState<EntitlementEffect>('allow')

  const eff = detail.data?.effectiveDecision

  return (
    <div
      className="rounded border-2 p-4 space-y-3"
      role="region"
      aria-label={`Manage ${targetType}:${targetKey}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="m-0 text-base font-semibold">
            Access rules for{' '}
            <code dir="ltr">
              {targetType}:{targetKey}
            </code>
          </h3>
          {eff ? (
            <p className="text-muted-foreground m-0 text-xs">
              Effective: <strong>{eff.accessMode}</strong> ·{' '}
              <strong>{eff.deniedVisibility}</strong> · preview:{' '}
              {eff.previewMode} (inherited from {eff.inheritedFrom})
            </p>
          ) : null}
        </div>
        <button
          type="button"
          className="admin-button admin-button--secondary"
          onClick={onClose}
        >
          Close
        </button>
      </div>

      {eff ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="admin-button admin-button--secondary"
            onClick={() =>
              void upsert.mutateAsync({
                targetType,
                targetKey,
                accessMode: 'public',
                deniedVisibility: 'show_locked',
              })
            }
          >
            Set Public
          </button>
          <button
            type="button"
            className="admin-button admin-button--secondary"
            onClick={() =>
              void upsert.mutateAsync({
                targetType,
                targetKey,
                accessMode: 'entitled',
                deniedVisibility: 'show_locked',
                previewMode: eff.previewMode,
                previewBlocks: eff.previewBlocks,
              })
            }
          >
            Set Locked (show)
          </button>
          <button
            type="button"
            className="admin-button admin-button--secondary"
            onClick={() =>
              void upsert.mutateAsync({
                targetType,
                targetKey,
                accessMode: 'entitled',
                deniedVisibility: 'hide',
              })
            }
          >
            Set Hidden (404)
          </button>
        </div>
      ) : null}

      <div className="grid gap-2 border-t pt-3 sm:grid-cols-4">
        <SelectField
          id="insp-owner-type"
          label="Owner"
          value={ownerType}
          onChange={(v) => setOwnerType(v as 'group' | 'account')}
          options={[
            { value: 'group', label: 'Group' },
            { value: 'account', label: 'Member ID' },
          ]}
        />
        {ownerType === 'group' ? (
          <SelectField
            id="insp-group"
            label="Group"
            value={groupId}
            onChange={setGroupId}
            options={[
              { value: '', label: 'Select group…' },
              ...groups.map((g) => ({
                value: String(g.id),
                label: g.nameFa || g.nameEn || g.slug,
              })),
            ]}
          />
        ) : (
          <TextField
            id="insp-acct"
            label="Member ID"
            value={accountId}
            onChange={setAccountId}
          />
        )}
        <SelectField
          id="insp-effect"
          label="Effect"
          value={effect}
          onChange={(v) => setEffect(v as EntitlementEffect)}
          options={[
            { value: 'allow', label: 'Allow' },
            { value: 'deny', label: 'Deny (block)' },
          ]}
        />
        <div className="flex items-end">
          <button
            type="button"
            className="admin-button w-full"
            disabled={
              bulkEnt.isPending ||
              (ownerType === 'group' ? !groupId : !accountId.trim())
            }
            onClick={async () => {
              await bulkEnt.mutateAsync({
                action: 'grant',
                effect,
                groupIds: ownerType === 'group' ? [Number(groupId)] : [],
                accountIds: ownerType === 'account' ? [Number(accountId)] : [],
                targets: [{ targetType, targetKey }],
              })
              toast.success(tr('Saved'))
            }}
          >
            Add {effect}
          </button>
        </div>
      </div>

      {detail.data?.entitlements?.length ? (
        <Table
          caption="Direct and inherited grants"
          rows={detail.data.entitlements}
          rowKey={(g) => g.id}
          columns={[
            { key: 'owner', header: 'Owner', render: (g) => g.ownerLabel },
            {
              key: 'effect',
              header: 'Effect',
              render: (g) => (
                <strong
                  className={
                    g.effect === 'deny'
                      ? 'text-destructive'
                      : 'text-emerald-700'
                  }
                >
                  {g.effect.toUpperCase()}
                </strong>
              ),
            },
            {
              key: 'scope',
              header: 'Scope',
              render: (g) => (
                <code dir="ltr">
                  {g.scopeType}:{g.scopeKey}
                  {g.inherited ? ' (inherited)' : ''}
                </code>
              ),
            },
            {
              key: 'rev',
              header: '',
              render: (g) =>
                !g.inherited ? (
                  <button
                    type="button"
                    className="admin-button admin-button--secondary"
                    onClick={async () => {
                      await bulkEnt.mutateAsync({
                        action: 'revoke',
                        effect: g.effect,
                        groupIds: g.ownerType === 'group' ? [g.ownerId] : [],
                        accountIds:
                          g.ownerType === 'account' ? [g.ownerId] : [],
                        targets: [
                          { targetType: g.scopeType, targetKey: g.scopeKey },
                        ],
                      })
                      toast.success(tr('Revoked'))
                    }}
                  >
                    Revoke
                  </button>
                ) : null,
            },
          ]}
        />
      ) : (
        <p className="text-muted-foreground m-0 text-sm">
          No explicit grants or denials cover this item yet.
        </p>
      )}
    </div>
  )
}

function GroupCard({
  group,
  plans,
  catalogItems,
}: {
  group: MemberGroupOut
  plans: { slug: string; titleEn: string }[]
  catalogItems: AccessCatalogItemOut[]
}) {
  const tr = useTr()
  const grant = useGrantGroupEntitlement(group.id)
  const bulkEnt = useBulkEntitlements()
  const [expanded, setExpanded] = useState(false)
  const detail = useGroupDetail(expanded ? group.id : null)
  const [planSlug, setPlanSlug] = useState('')
  const [scopeChoice, setScopeChoice] = useState('')
  const [scopeType, setScopeType] = useState('course')
  const [scopeKey, setScopeKey] = useState('')
  const [effect, setEffect] = useState<EntitlementEffect>('allow')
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
        <div className="flex items-center gap-2">
          <code dir="ltr" className="text-xs">
            {group.slug}
          </code>
          <button
            type="button"
            className="admin-button admin-button--secondary"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? 'Hide details' : 'Members & rules'}
          </button>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-4">
        <SelectField
          id={`grp-plan-${group.id}`}
          label="Plan (optional)"
          value={planSlug}
          onChange={setPlanSlug}
          options={[
            { value: '', label: 'Content item / custom' },
            ...plans.map((p) => ({ value: p.slug, label: p.titleEn })),
          ]}
        />
        {!planSlug ? (
          <>
            <SelectField
              id={`grp-pick-${group.id}`}
              label="Pick content"
              value={scopeChoice}
              onChange={(val) => {
                setScopeChoice(val)
                const sep = val.indexOf(':')
                if (sep > 0) {
                  setScopeType(val.slice(0, sep))
                  setScopeKey(val.slice(sep + 1))
                }
              }}
              options={[
                { value: '', label: 'Choose or type below…' },
                ...catalogItems.map((it) => ({
                  value: `${it.targetType}:${it.targetKey}`,
                  label: `[${it.targetType}] ${it.titleFa || it.titleEn}`,
                })),
              ]}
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
        <SelectField
          id={`grp-eff-${group.id}`}
          label="Effect"
          value={effect}
          onChange={(v) => setEffect(v as EntitlementEffect)}
          options={[
            { value: 'allow', label: 'Allow' },
            { value: 'deny', label: 'Deny' },
          ]}
        />
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <TextField
          id={`grp-days-${group.id}`}
          label="Duration days"
          value={days}
          onChange={setDays}
          placeholder="Permanent"
        />
        <button
          type="button"
          className="admin-button admin-button--secondary"
          disabled={(!planSlug && !scopeKey.trim()) || grant.isPending}
          onClick={async () => {
            await grant.mutateAsync({
              planSlug: planSlug || undefined,
              scopeType: planSlug ? undefined : scopeType,
              scopeKey: planSlug ? undefined : scopeKey.trim(),
              effect,
              durationDays: days ? Number(days) : null,
              reason: `Group ${group.slug}`,
            })
            setScopeKey('')
            setScopeChoice('')
            toast.success(tr('Saved'))
          }}
        >
          {tr('Grant access')}
        </button>
      </div>

      {expanded && detail.data ? (
        <div className="space-y-3 border-t pt-3">
          <div className="text-xs">
            <strong>Members ({detail.data.members?.length ?? 0}):</strong>{' '}
            {detail.data.members?.length
              ? detail.data.members
                  .map((m) => m.displayName || m.email)
                  .join(', ')
              : 'No members yet.'}
          </div>
          {detail.data.entitlements?.length ? (
            <Table
              caption="Active group entitlements"
              rows={detail.data.entitlements}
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
                  key: 'eff',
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
                  key: 'rev',
                  header: '',
                  render: (e) => (
                    <button
                      type="button"
                      className="admin-button admin-button--secondary"
                      onClick={async () => {
                        await bulkEnt.mutateAsync({
                          action: 'revoke',
                          effect: e.effect ?? 'allow',
                          groupIds: [group.id],
                          targets: [
                            {
                              targetType: e.scopeType,
                              targetKey: e.scopeKey,
                            },
                          ],
                        })
                        toast.success(tr('Revoked'))
                      }}
                    >
                      Revoke
                    </button>
                  ),
                },
              ]}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
