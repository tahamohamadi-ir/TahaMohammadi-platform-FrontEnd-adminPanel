import { useState } from 'react'
import { toast } from 'sonner'

import { SelectField, Table, TextField } from '@/components/ui/primitives'
import type { EntitlementEffect, MemberGroupOut } from '@/lib/api/access'
import {
  useAccessCatalog,
  useBulkEntitlements,
  useCreateGroup,
  useGrantGroupEntitlement,
  useGroupDetail,
  usePlans,
} from '@/lib/api/hooks/useAccess'
import { useTr } from '@/lib/i18n/copy'

export function AccessGroupsTab({ groups }: { groups: MemberGroupOut[] }) {
  const tr = useTr()
  const plans = usePlans()
  const catalog = useAccessCatalog()
  const createGroup = useCreateGroup()
  const [groupSlug, setGroupSlug] = useState('')
  const [groupFa, setGroupFa] = useState('')
  const [groupEn, setGroupEn] = useState('')

  return (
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
        disabled={!groupSlug.trim() || !groupFa.trim() || createGroup.isPending}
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

      {groups.map((g) => (
        <GroupCard
          key={g.id}
          group={g}
          plans={plans.data?.items ?? []}
          catalogItems={catalog.data?.items ?? []}
        />
      ))}
    </section>
  )
}

function GroupCard({
  group,
  plans,
  catalogItems,
}: {
  group: MemberGroupOut
  plans: { slug: string; titleEn: string }[]
  catalogItems: {
    targetType: string
    targetKey: string
    titleFa: string
    titleEn: string
  }[]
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
    <div className="space-y-3 rounded border p-4">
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
          label={tr('Effect')}
          value={effect}
          onChange={(v) => setEffect(v as EntitlementEffect)}
          options={[
            { value: 'allow', label: tr('Allow') },
            { value: 'deny', label: tr('Deny') },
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
                  header: tr('Effect'),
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
                            { targetType: e.scopeType, targetKey: e.scopeKey },
                          ],
                        })
                        toast.success(tr('Revoked'))
                      }}
                    >
                      {tr('Revoke')}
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
