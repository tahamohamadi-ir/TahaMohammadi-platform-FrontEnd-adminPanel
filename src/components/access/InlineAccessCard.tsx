import { useState } from 'react'
import { toast } from 'sonner'

import { MemberAutocomplete } from '@/components/access/MemberAutocomplete'
import { SelectField, TextField } from '@/components/ui/primitives'
import type {
  AccessMode,
  DeniedVisibility,
  EntitlementEffect,
  PreviewMode,
  TargetType,
} from '@/lib/api/access'
import type { ContentDetailOut } from '@/lib/api/content'
import {
  useAccessItemDetail,
  useBulkEntitlements,
  useDeletePolicy,
  useGroups,
  useUpsertPolicy,
} from '@/lib/api/hooks/useAccess'
import { useTr } from '@/lib/i18n/copy'

const SUPPORTED_ENTITIES = new Set([
  'project',
  'book',
  'article',
  'course',
  'lesson',
])

const PREVIEW_OPTIONS: { value: PreviewMode; label: string }[] = [
  { value: 'summary', label: 'Summary only' },
  { value: 'first_n_blocks', label: 'First N blocks' },
  { value: 'none', label: 'No preview' },
]

function resolveTarget(
  entity: string,
  content: ContentDetailOut,
): { targetType: TargetType; targetKey: string } | null {
  if (!SUPPORTED_ENTITIES.has(entity)) return null
  const fields = (content.fields ?? {}) as Record<string, unknown>
  const slug =
    typeof fields.slug === 'string' && fields.slug.trim()
      ? fields.slug.trim()
      : ''
  if (!slug) return null
  if (entity === 'lesson') {
    const courseSlug =
      (typeof fields.courseSlug === 'string' && fields.courseSlug.trim()) ||
      (typeof fields.course_slug === 'string' && fields.course_slug.trim()) ||
      ''
    if (!courseSlug) return null
    return { targetType: 'lesson', targetKey: `${courseSlug}/${slug}` }
  }
  return { targetType: entity as TargetType, targetKey: slug }
}

export function InlineAccessCard({
  entity,
  content,
}: {
  entity: string
  content: ContentDetailOut
}) {
  const tr = useTr()
  const resolved = resolveTarget(entity, content)
  const detail = useAccessItemDetail(
    resolved?.targetType ?? null,
    resolved?.targetKey ?? null,
  )
  const groups = useGroups()
  const upsert = useUpsertPolicy()
  const removePolicy = useDeletePolicy()
  const bulkEnt = useBulkEntitlements()

  const [grantKind, setGrantKind] = useState<'group' | 'account'>('group')
  const [selectedGroupId, setSelectedGroupId] = useState('')
  const [memberIdInput, setMemberIdInput] = useState('')
  const [effect, setEffect] = useState<EntitlementEffect>('allow')
  const [previewBlocksInput, setPreviewBlocksInput] = useState('2')

  if (!resolved) return null

  const { targetType, targetKey } = resolved
  const eff = detail.data?.effectiveDecision
  const directPol = detail.data?.directPolicy
  const isLocked = eff ? eff.accessMode !== 'public' : false
  const supportsBlocks = targetType === 'lesson' || targetType === 'article'

  async function applyPreset(
    mode: AccessMode,
    deniedVisibility: DeniedVisibility,
    previewMode?: PreviewMode,
    previewBlocks?: number,
  ) {
    try {
      await upsert.mutateAsync({
        targetType,
        targetKey,
        accessMode: mode,
        deniedVisibility,
        previewMode: previewMode ?? eff?.previewMode ?? 'summary',
        previewBlocks: previewBlocks ?? eff?.previewBlocks ?? 2,
      })
      toast.success(tr('Saved'))
    } catch {
      toast.error('Could not save access policy.')
    }
  }

  async function handleGrant() {
    const accountIds =
      grantKind === 'account' && Number.isFinite(Number(memberIdInput))
        ? [Number(memberIdInput)]
        : []
    const groupIds =
      grantKind === 'group' && Number.isFinite(Number(selectedGroupId))
        ? [Number(selectedGroupId)]
        : []
    if (!accountIds.length && !groupIds.length) return
    try {
      await bulkEnt.mutateAsync({
        action: 'grant',
        effect,
        accountIds,
        groupIds,
        targets: [{ targetType, targetKey }],
        reason: `Inline ${targetType}:${targetKey}`,
      })
      setMemberIdInput('')
      toast.success(tr('Saved'))
    } catch {
      toast.error('Could not update access grant.')
    }
  }

  async function handleRevoke(
    ownerType: 'account' | 'group',
    ownerId: number,
    grantEffect: EntitlementEffect,
    scopeType: string,
    scopeKey: string,
  ) {
    try {
      await bulkEnt.mutateAsync({
        action: 'revoke',
        effect: grantEffect,
        accountIds: ownerType === 'account' ? [ownerId] : [],
        groupIds: ownerType === 'group' ? [ownerId] : [],
        targets: [{ targetType: scopeType, targetKey: scopeKey }],
      })
      toast.success(tr('Revoked'))
    } catch {
      toast.error('Could not revoke grant.')
    }
  }

  return (
    <section
      className="admin-panel mt-4 space-y-3"
      aria-label="Access & visibility"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-base font-semibold">
          {tr('Access & visibility')}
        </h2>
        <code dir="ltr" className="text-muted-foreground text-xs">
          {targetType}:{targetKey}
        </code>
      </div>

      {eff ? (
        <p className="text-muted-foreground m-0 text-xs">
          {directPol ? 'Direct policy' : `Inherited from ${eff.inheritedFrom}`}{' '}
          ·{' '}
          <strong>
            {eff.accessMode === 'public'
              ? 'Public'
              : eff.deniedVisibility === 'hide'
                ? 'Hidden'
                : 'Locked'}
          </strong>
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-1.5">
        <button
          type="button"
          className={`admin-button ${eff?.accessMode === 'public' ? '' : 'admin-button--secondary'}`}
          disabled={upsert.isPending}
          onClick={() => void applyPreset('public', 'show_locked')}
        >
          Public (free for all)
        </button>
        <button
          type="button"
          className={`admin-button ${isLocked && eff?.deniedVisibility === 'show_locked' ? '' : 'admin-button--secondary'}`}
          disabled={upsert.isPending}
          onClick={() => void applyPreset('entitled', 'show_locked')}
        >
          Locked (show in lists)
        </button>
        <button
          type="button"
          className={`admin-button ${isLocked && eff?.deniedVisibility === 'hide' ? '' : 'admin-button--secondary'}`}
          disabled={upsert.isPending}
          onClick={() => void applyPreset('entitled', 'hide')}
        >
          Hidden (private)
        </button>
      </div>

      {directPol ? (
        <button
          type="button"
          className="text-muted-foreground text-xs underline"
          onClick={() =>
            void removePolicy
              .mutateAsync(directPol.id)
              .then(() => toast.success('Restored inheritance.'))
          }
        >
          Reset to inherited
        </button>
      ) : null}

      {isLocked && supportsBlocks ? (
        <div className="space-y-2 border-t pt-2">
          <SelectField
            id="inline-preview-mode"
            label="Preview when locked"
            value={eff?.previewMode ?? 'summary'}
            onChange={(v) =>
              void applyPreset(
                eff?.accessMode ?? 'entitled',
                eff?.deniedVisibility ?? 'show_locked',
                v as PreviewMode,
                Number(previewBlocksInput) || eff?.previewBlocks || 2,
              )
            }
            options={PREVIEW_OPTIONS}
          />
          {eff?.previewMode === 'first_n_blocks' ? (
            <div className="flex items-end gap-2">
              <TextField
                id="inline-preview-blocks"
                label="Preview blocks (1–20)"
                value={previewBlocksInput}
                onChange={setPreviewBlocksInput}
              />
              <button
                type="button"
                className="admin-button admin-button--secondary"
                onClick={() =>
                  void applyPreset(
                    eff.accessMode,
                    eff.deniedVisibility,
                    'first_n_blocks',
                    Math.min(20, Math.max(1, Number(previewBlocksInput) || 2)),
                  )
                }
              >
                Apply
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-2 border-t pt-2">
        <div className="grid grid-cols-2 gap-2">
          <SelectField
            id="inline-grant-kind"
            label="Grant target"
            value={grantKind}
            onChange={(v) => setGrantKind(v as 'group' | 'account')}
            options={[
              { value: 'group', label: tr('Group') },
              { value: 'account', label: tr('Member') },
            ]}
          />
          <SelectField
            id="inline-grant-effect"
            label={tr('Effect')}
            value={effect}
            onChange={(v) => setEffect(v as EntitlementEffect)}
            options={[
              { value: 'allow', label: tr('Allow') },
              { value: 'deny', label: tr('Deny') },
            ]}
          />
        </div>
        {grantKind === 'group' ? (
          <SelectField
            id="inline-grant-group"
            label={tr('Group')}
            value={selectedGroupId}
            onChange={setSelectedGroupId}
            options={[
              { value: '', label: tr('Select group…') },
              ...(groups.data?.items ?? []).map((g) => ({
                value: String(g.id),
                label: g.nameFa || g.nameEn || g.slug,
              })),
            ]}
          />
        ) : (
          <MemberAutocomplete
            id="inline-grant-member"
            label="Member"
            value={memberIdInput}
            onChange={(id) => setMemberIdInput(id)}
          />
        )}
        <button
          type="button"
          className="admin-button admin-button--secondary w-full"
          disabled={
            bulkEnt.isPending ||
            (grantKind === 'group' ? !selectedGroupId : !memberIdInput.trim())
          }
          onClick={() => void handleGrant()}
        >
          {effect === 'deny' ? 'Block access (Deny)' : 'Grant access (Allow)'}
        </button>
      </div>

      {detail.data?.entitlements?.length ? (
        <ul className="m-0 list-none space-y-1.5 border-t p-0 pt-2 text-xs">
          {(detail.data.entitlements ?? []).map((g) => (
            <li
              key={g.id}
              className="flex items-center justify-between gap-2 rounded bg-muted/40 px-2 py-1"
            >
              <span className="min-w-0 truncate">
                <strong
                  className={
                    g.effect === 'deny'
                      ? 'text-destructive'
                      : 'text-emerald-700'
                  }
                >
                  {g.effect.toUpperCase()}
                </strong>{' '}
                {g.ownerLabel}
                {g.inherited ? ` (via ${g.scopeType})` : ''}
              </span>
              {!g.inherited ? (
                <button
                  type="button"
                  className="text-destructive shrink-0 underline"
                  onClick={() =>
                    void handleRevoke(
                      g.ownerType,
                      g.ownerId,
                      g.effect,
                      g.scopeType,
                      g.scopeKey,
                    )
                  }
                >
                  ×
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
