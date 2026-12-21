import { useState } from 'react'
import { toast } from 'sonner'

import { AccessCatalogTab } from '@/components/access/AccessCatalogTab'
import { AccessGroupsTab } from '@/components/access/AccessGroupsTab'
import { AccessPoliciesTab } from '@/components/access/AccessPoliciesTab'
import { AccessTreeTab } from '@/components/access/AccessTreeTab'
import type {
  AccessMode,
  AccessPolicyOut,
  DeniedVisibility,
  MemberGroupOut,
  PreviewMode,
} from '@/lib/api/access'
import {
  useDeletePolicy,
  useGroups,
  useUpsertPolicy,
} from '@/lib/api/hooks/useAccess'
import { useTr } from '@/lib/i18n/copy'

const EMPTY_GROUPS: MemberGroupOut[] = []

export function AccessControlPage() {
  const tr = useTr()
  const [tab, setTab] = useState<'catalog' | 'tree' | 'policies' | 'groups'>(
    'catalog',
  )
  const [inspectedTarget, setInspectedTarget] = useState<{
    targetType: string
    targetKey: string
  } | null>(null)

  const groups = useGroups()
  const groupItems = groups.data?.items ?? EMPTY_GROUPS
  const upsert = useUpsertPolicy()
  const remove = useDeletePolicy()

  async function savePolicy(
    tType: string,
    tKey: string,
    mode: AccessMode,
    cost?: number | null,
    vis?: DeniedVisibility,
    prev?: PreviewMode,
    blocks?: number,
    note?: string,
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

  return (
    <main className="page">
      <h1>{tr('Access & Groups')}</h1>
      <p className="text-muted-foreground max-w-3xl">
        {tr(
          'Manage per-user and per-group access across courses, lessons, projects, books, and articles.',
        )}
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
        <AccessCatalogTab
          groups={groupItems}
          inspectedTarget={inspectedTarget}
          setInspectedTarget={setInspectedTarget}
        />
      ) : null}

      {tab === 'tree' ? (
        <AccessTreeTab
          onSavePolicy={(t, k, m) => savePolicy(t, k, m)}
          onClearOverride={clearOverride}
          onInspectLesson={(key) => {
            setInspectedTarget({ targetType: 'lesson', targetKey: key })
            setTab('catalog')
          }}
        />
      ) : null}

      {tab === 'policies' ? (
        <AccessPoliciesTab
          saving={upsert.isPending}
          onSavePolicy={(t, k, m, c, v, p, b, n) =>
            savePolicy(t, k, m, c, v, p, b, n)
          }
          onClearOverride={clearOverride}
        />
      ) : null}

      {tab === 'groups' ? <AccessGroupsTab groups={groupItems} /> : null}
    </main>
  )
}
