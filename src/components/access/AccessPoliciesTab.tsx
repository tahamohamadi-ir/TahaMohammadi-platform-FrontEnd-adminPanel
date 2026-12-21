import { useState } from 'react'

import {
  MODE_OPTIONS,
  PREVIEW_OPTIONS,
  TARGET_OPTIONS,
  VISIBILITY_OPTIONS,
} from '@/components/access/access-options'
import { SelectField, Table, TextField } from '@/components/ui/primitives'
import type {
  AccessMode,
  AccessPolicyOut,
  DeniedVisibility,
  PreviewMode,
  TargetType,
} from '@/lib/api/access'
import { useAccessPolicies } from '@/lib/api/hooks/useAccess'
import { useTr } from '@/lib/i18n/copy'

export function AccessPoliciesTab({
  saving,
  onSavePolicy,
  onClearOverride,
}: {
  saving: boolean
  onSavePolicy: (
    tType: string,
    tKey: string,
    mode: AccessMode,
    cost: number | null,
    vis: DeniedVisibility,
    prev: PreviewMode,
    blocks: number,
    note: string,
  ) => Promise<void>
  onClearOverride: (policy: AccessPolicyOut | null) => Promise<void>
}) {
  const tr = useTr()
  const policies = useAccessPolicies()
  const [targetType, setTargetType] = useState<TargetType>('project')
  const [targetKey, setTargetKey] = useState('')
  const [accessMode, setAccessMode] = useState<AccessMode>('entitled')
  const [deniedVisibility, setDeniedVisibility] =
    useState<DeniedVisibility>('show_locked')
  const [previewMode, setPreviewMode] = useState<PreviewMode>('summary')
  const [previewBlocks, setPreviewBlocks] = useState('2')
  const [creditCost, setCreditCost] = useState('')
  const [note, setNote] = useState('')

  return (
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
          label={tr('Access mode')}
          value={accessMode}
          onChange={(v) => setAccessMode(v as AccessMode)}
          options={MODE_OPTIONS}
        />
        <SelectField
          id="pol-vis"
          label={tr('When denied')}
          value={deniedVisibility}
          onChange={(v) => setDeniedVisibility(v as DeniedVisibility)}
          options={VISIBILITY_OPTIONS}
        />
        <SelectField
          id="pol-prev"
          label={tr('Preview mode')}
          value={previewMode}
          onChange={(v) => setPreviewMode(v as PreviewMode)}
          options={PREVIEW_OPTIONS}
        />
        <TextField
          id="pol-blocks"
          label={tr('Preview blocks (1–20)')}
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
        <TextField id="pol-note" label="Note" value={note} onChange={setNote} />
      </div>
      <button
        type="button"
        className="admin-button"
        disabled={!targetKey.trim() || saving}
        onClick={() =>
          void onSavePolicy(
            targetType,
            targetKey.trim(),
            accessMode,
            creditCost ? Number(creditCost) : null,
            deniedVisibility,
            previewMode,
            Math.min(20, Math.max(1, Number(previewBlocks) || 2)),
            note,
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
              header: tr('When denied'),
              render: (r) => r.deniedVisibility ?? 'show_locked',
            },
            {
              key: 'prev',
              header: tr('Preview'),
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
                  onClick={() => void onClearOverride(r)}
                >
                  {tr('Delete')}
                </button>
              ),
            },
          ]}
        />
      ) : null}
    </section>
  )
}
