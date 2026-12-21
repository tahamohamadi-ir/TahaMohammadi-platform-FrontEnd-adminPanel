import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import {
  CATALOG_TYPE_OPTIONS,
  MODE_OPTIONS,
  PREVIEW_OPTIONS,
  STATUS_FILTER_OPTIONS,
  VISIBILITY_OPTIONS,
} from '@/components/access/access-options'
import { ItemAccessInspector } from '@/components/access/ItemAccessInspector'
import { MemberAutocomplete } from '@/components/access/MemberAutocomplete'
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
  DeniedVisibility,
  EntitlementEffect,
  MemberGroupOut,
  PreviewMode,
} from '@/lib/api/access'
import {
  useAccessCatalog,
  useBulkEntitlements,
  useBulkUpsertPolicy,
} from '@/lib/api/hooks/useAccess'
import { useTr } from '@/lib/i18n/copy'

function itemId(item: Pick<AccessCatalogItemOut, 'targetType' | 'targetKey'>) {
  return `${item.targetType}:${item.targetKey}`
}

export function AccessCatalogTab({
  groups,
  inspectedTarget,
  setInspectedTarget,
}: {
  groups: MemberGroupOut[]
  inspectedTarget: { targetType: string; targetKey: string } | null
  setInspectedTarget: (
    next: { targetType: string; targetKey: string } | null,
  ) => void
}) {
  const tr = useTr()
  const [catalogType, setCatalogType] = useState('')
  const [catalogSearch, setCatalogSearch] = useState('')
  const [catalogStatus, setCatalogStatus] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])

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
  const bulkPolicy = useBulkUpsertPolicy()
  const bulkEnt = useBulkEntitlements()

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
    setSelectedIds(allSelected ? [] : visibleCatalog.map(itemId))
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
      toast.error('Select a group or choose a member.')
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
    <section className="admin-panel space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <SelectField
          id="cat-type"
          label={tr('Content type')}
          value={catalogType}
          onChange={(v) => {
            setCatalogType(v)
            setSelectedIds([])
          }}
          options={CATALOG_TYPE_OPTIONS}
        />
        <SelectField
          id="cat-status"
          label={tr('Visibility')}
          value={catalogStatus}
          onChange={setCatalogStatus}
          options={STATUS_FILTER_OPTIONS}
        />
        <TextField
          id="cat-search"
          label={tr('Search title or slug')}
          value={catalogSearch}
          onChange={setCatalogSearch}
          placeholder="e.g. calculus, watch8…"
        />
      </div>

      {selectedTargets.length > 0 ? (
        <div className="space-y-3 rounded border bg-muted/40 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <strong>{selectedTargets.length} selected</strong>
            <button
              type="button"
              className="text-muted-foreground text-xs underline"
              onClick={() => setSelectedIds([])}
            >
              {tr('Clear selection')}
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-5">
            <SelectField
              id="bulk-mode"
              label={tr('Access mode')}
              value={bulkMode}
              onChange={(v) => setBulkMode(v as AccessMode)}
              options={MODE_OPTIONS}
            />
            <SelectField
              id="bulk-vis"
              label={tr('When denied')}
              value={bulkVisibility}
              onChange={(v) => setBulkVisibility(v as DeniedVisibility)}
              options={VISIBILITY_OPTIONS}
            />
            <SelectField
              id="bulk-prev"
              label={tr('Preview')}
              value={bulkPreview}
              onChange={(v) => setBulkPreview(v as PreviewMode)}
              options={PREVIEW_OPTIONS}
            />
            <TextField
              id="bulk-blocks"
              label={tr('Blocks')}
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
                {tr('Apply policy')} ({selectedTargets.length})
              </button>
            </div>
          </div>
          <div className="grid gap-2 border-t pt-2 sm:grid-cols-5">
            <SelectField
              id="bulk-grp"
              label={tr('Group')}
              value={bulkGroupId}
              onChange={setBulkGroupId}
              options={[
                { value: '', label: tr('None') },
                ...groups.map((g) => ({
                  value: String(g.id),
                  label: g.nameFa || g.nameEn || g.slug,
                })),
              ]}
            />
            <MemberAutocomplete
              id="bulk-acct"
              label="Member"
              value={bulkAccountId}
              onChange={(id) => setBulkAccountId(id)}
            />
            <SelectField
              id="bulk-effect"
              label={tr('Effect')}
              value={bulkEffect}
              onChange={(v) => setBulkEffect(v as EntitlementEffect)}
              options={[
                { value: 'allow', label: tr('Allow') },
                { value: 'deny', label: tr('Deny (block)') },
              ]}
            />
            <div className="flex items-end">
              <button
                type="button"
                className="admin-button admin-button--secondary w-full"
                disabled={bulkEnt.isPending}
                onClick={() => void runBulkEntitlement('grant')}
              >
                {bulkEffect === 'deny' ? tr('Add deny') : tr('Add allow')}
              </button>
            </div>
            <div className="flex items-end">
              <button
                type="button"
                className="admin-button admin-button--secondary w-full"
                disabled={bulkEnt.isPending}
                onClick={() => void runBulkEntitlement('revoke')}
              >
                {tr('Revoke')}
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
              {tr('Select all visible')} ({visibleCatalog.length})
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
                  header: tr('Item'),
                  render: (row) => (
                    <div>
                      <div className="font-medium">
                        {row.titleFa || row.titleEn}
                      </div>
                      <code dir="ltr" className="text-muted-foreground text-xs">
                        {row.targetType}:{row.targetKey}
                      </code>
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: tr('Effective rule'),
                  render: (row) => {
                    const label =
                      row.effectiveAccessMode === 'public'
                        ? tr('Public')
                        : row.effectiveDeniedVisibility === 'hide'
                          ? tr('Hidden (404)')
                          : `Locked (${row.effectivePreviewMode})`
                    return (
                      <span className="text-xs">
                        <strong>{label}</strong>
                        <span className="text-muted-foreground block">
                          {row.directPolicy
                            ? tr('Direct')
                            : `${tr('Inherited')}: ${row.inheritedFrom}`}
                        </span>
                      </span>
                    )
                  },
                },
                {
                  key: 'grants',
                  header: tr('Grants'),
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
                      {tr('Manage')}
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
          groups={groups}
          onClose={() => setInspectedTarget(null)}
        />
      ) : null}
    </section>
  )
}
