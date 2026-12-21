import { useState } from 'react'
import { toast } from 'sonner'

import { MemberAutocomplete } from '@/components/access/MemberAutocomplete'
import { SelectField, Table } from '@/components/ui/primitives'
import type { EntitlementEffect, MemberGroupOut } from '@/lib/api/access'
import {
  useAccessItemDetail,
  useBulkEntitlements,
  useUpsertPolicy,
} from '@/lib/api/hooks/useAccess'
import { useTr } from '@/lib/i18n/copy'

export function ItemAccessInspector({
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
      className="space-y-3 rounded border-2 p-4"
      role="region"
      aria-label={`Manage ${targetType}:${targetKey}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="m-0 text-base font-semibold">
            {tr('Access rules for')}{' '}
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
          {tr('Close')}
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
            {tr('Set Public')}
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
            {tr('Set Locked (show)')}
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
            {tr('Set Hidden (404)')}
          </button>
        </div>
      ) : null}

      <div className="grid gap-2 border-t pt-3 sm:grid-cols-4">
        <SelectField
          id="insp-owner-type"
          label={tr('Owner')}
          value={ownerType}
          onChange={(v) => setOwnerType(v as 'group' | 'account')}
          options={[
            { value: 'group', label: tr('Group') },
            { value: 'account', label: tr('Member') },
          ]}
        />
        {ownerType === 'group' ? (
          <SelectField
            id="insp-group"
            label={tr('Group')}
            value={groupId}
            onChange={setGroupId}
            options={[
              { value: '', label: tr('Select group…') },
              ...groups.map((g) => ({
                value: String(g.id),
                label: g.nameFa || g.nameEn || g.slug,
              })),
            ]}
          />
        ) : (
          <MemberAutocomplete
            id="insp-acct"
            label="Member"
            value={accountId}
            onChange={(id) => setAccountId(id)}
          />
        )}
        <SelectField
          id="insp-effect"
          label={tr('Effect')}
          value={effect}
          onChange={(v) => setEffect(v as EntitlementEffect)}
          options={[
            { value: 'allow', label: tr('Allow') },
            { value: 'deny', label: tr('Deny (block)') },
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
            {effect === 'deny' ? tr('Add deny') : tr('Add allow')}
          </button>
        </div>
      </div>

      {detail.data?.entitlements?.length ? (
        <Table
          caption="Direct and inherited grants"
          rows={detail.data.entitlements}
          rowKey={(g) => g.id}
          columns={[
            { key: 'owner', header: tr('Owner'), render: (g) => g.ownerLabel },
            {
              key: 'effect',
              header: tr('Effect'),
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
              header: tr('Scope'),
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
                    {tr('Revoke')}
                  </button>
                ) : null,
            },
          ]}
        />
      ) : (
        <p className="text-muted-foreground m-0 text-sm">
          {tr('No explicit grants or denials cover this item yet.')}
        </p>
      )}
    </div>
  )
}
