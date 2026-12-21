import { useRef, useState } from 'react'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { DateText } from '@/components/ui/DateText'
import { Link, useNavigate, useParams } from 'react-router-dom'

import {
  Notice,
  SelectField,
  TextField,
  ValidationSummary,
  type ValidationIssue,
} from '@/components/ui/primitives'
import { LoadingState } from '@/components/ui/states'
import { AdminApiError } from '@/lib/api/auth'
import { entitySupportsStory } from '@/lib/api/content'
import {
  useContentDetail,
  useContentSchema,
  useCreateContent,
  useTransitionContent,
  useUpdateContent,
} from '@/lib/api/hooks/useContent'
import {
  useContentRevisions,
  useCreateContentRevision,
  useRestoreContentRevision,
} from '@/lib/api/hooks/useContentRevisions'
import { entitySupportsPreview } from '@/lib/api/preview'
import { useCopy, useTr } from '@/lib/i18n/copy'
import { FamilyEditor } from '@/pages/content-edit/FamilyEditorSection'
import { HistorySection } from '@/pages/content-edit/HistorySection'
import { LifecycleSection } from '@/pages/content-edit/LifecycleSection'
import { PreviewLinkSection } from '@/pages/content-edit/PreviewLinkSection'
import { InlineAccessCard } from '@/components/access/InlineAccessCard'
import {
  metadataStatusOptions,
  SchemaField,
} from '@/pages/content-edit/SchemaField'
import { RepoSourceNote } from '@/components/learning/RepoSourceNote'
import { StorySection } from '@/pages/content-edit/StorySection'
import { entityLabel } from '@/pages/ContentListPage'
import { familyEditorKeys } from '@/components/editor/family-keys'

/** Content create/edit (ADMIN-160/170). Create POSTs once; edit PUTs with
 * If-Match updatedAt. Lifecycle transitions always go through the dedicated
 * transition operation with a confirmation dialog for publish. The server
 * remains the only authority on allowed transitions. Sections live in
 * `pages/content-edit/`. */
export function ContentEditPage({ entity }: { entity: string }) {
  const tr = useTr()
  const params = useParams()
  const t = useCopy()
  const navigate = useNavigate()
  const idFromRoute = params.id ? Number(params.id) : undefined
  const isEdit = idFromRoute !== undefined && !Number.isNaN(idFromRoute)

  const detail = useContentDetail(entity, idFromRoute ?? 0)
  const schema = useContentSchema()
  const create = useCreateContent(entity)
  const update = useUpdateContent(entity)
  const transition = useTransitionContent(entity)

  const [issues, setIssues] = useState<ValidationIssue[]>([])
  const [conflict, setConflict] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  // Values from the family editor, keyed by record so a stale snapshot from a
  // previous record is never sent.
  const familyValues = useRef<{
    id: number
    values: Record<string, unknown>
  } | null>(null)

  const data = isEdit && detail.isSuccess ? detail.data : undefined
  const entityFields = schema.data?.entities[entity]?.fields ?? []
  // Once a record exists its family editor owns the fields it renders, and the
  // story panel owns storyId; show only what neither covers so each field
  // appears (and saves) once. Creating a record has no family editor yet.
  const ownedKeys = familyEditorKeys(entity)
  const formFields =
    isEdit && data
      ? entityFields.filter(
          (spec) =>
            !ownedKeys.has(spec.key) &&
            !(spec.key === 'storyId' && entitySupportsStory(entity)),
        )
      : entityFields
  const approvalBlocked =
    data?.approvalState != null && data.approvalState !== 'approved'
  const revisions = useContentRevisions(entity, idFromRoute ?? 0)
  const createRevision = useCreateContentRevision(entity, idFromRoute ?? 0)
  const restoreRevision = useRestoreContentRevision(entity, idFromRoute ?? 0)
  const busy =
    create.isPending ||
    update.isPending ||
    transition.isPending ||
    createRevision.isPending ||
    restoreRevision.isPending

  function fieldIssuesFrom(error: AdminApiError): ValidationIssue[] {
    return Object.entries(error.fieldErrors).map(([field, message]) => ({
      field,
      message,
      targetId: field,
    }))
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIssues([])
    setConflict(false)
    setSaved(false)
    setActionError(null)

    const form = new FormData(event.currentTarget)
    const title = String(form.get('title') ?? '').trim()
    const slug = String(form.get('slug') ?? '').trim()
    const locale = String(form.get('locale') ?? 'en')
    const status = String(form.get('status') ?? 'draft')

    const nextIssues: ValidationIssue[] = []
    if (!title) {
      nextIssues.push({
        field: 'title',
        message: 'Title is required.',
        targetId: 'title',
      })
    }
    if (!slug) {
      nextIssues.push({
        field: 'slug',
        message: 'Slug is required.',
        targetId: 'slug',
      })
    }
    if (nextIssues.length > 0) {
      setIssues(nextIssues)
      return
    }

    const family =
      data && familyValues.current?.id === data.id ? familyValues.current : null
    const fields: Record<string, unknown> = {
      ...(family?.values ?? data?.fields ?? {}),
    }
    for (const spec of entityFields) {
      const raw = form.get(`field-${spec.key}`)
      if (raw === null) continue
      // Diff against the loaded value: untouched schema fields stay out of
      // the payload so explicit-null clears cannot wipe them by accident.
      const initial = String(data?.fields[spec.key] ?? '')
      if (String(raw) === initial) continue
      if (spec.type === 'media' || spec.type === 'number') {
        fields[spec.key] = raw === '' ? null : Number(raw)
      } else if (spec.type === 'boolean') {
        fields[spec.key] = raw === 'true'
      } else {
        fields[spec.key] = String(raw)
      }
    }

    try {
      if (isEdit && data) {
        await update.mutateAsync({
          id: data.id,
          payload: { title, slug, status, fields },
          ifMatch: data.updatedAt,
        })
        setSaved(true)
      } else {
        const created = await create.mutateAsync({
          title,
          slug,
          locale,
          status,
          fields,
        })
        void navigate(`/content/${entity}/${created.id}`)
      }
    } catch (error) {
      if (error instanceof AdminApiError && error.kind === 'conflict') {
        setConflict(true)
        return
      }
      if (error instanceof AdminApiError && error.kind === 'validation') {
        setIssues(fieldIssuesFrom(error))
        return
      }
      setIssues([
        {
          field: 'form',
          message:
            error instanceof AdminApiError
              ? error.message
              : tr('Saving failed. Try again.'),
          targetId: 'content-form-title',
        },
      ])
    }
  }

  async function runTransition(to: string, scheduledFor?: string | null) {
    if (!data) return
    setActionError(null)
    try {
      await transition.mutateAsync({ id: data.id, to, scheduledFor })
    } catch (error) {
      setActionError(
        error instanceof AdminApiError
          ? error.message
          : tr('Transition failed. Try again.'),
      )
    }
  }

  const noun = entityLabel(entity).replace(/s$/, '').toLowerCase()

  return (
    <main className="page" dir={data?.locale === 'fa' ? 'rtl' : 'ltr'}>
      <p className="mb-2">
        <Link to={`/content/${entity}`} className="admin-small no-underline">
          ← {entityLabel(entity)}
        </Link>
      </p>
      <h1>{isEdit ? `Edit ${noun}` : `New ${noun}`}</h1>

      {isEdit && detail.isPending ? (
        <LoadingState label={t('loading')} variant="form" rows={5} />
      ) : null}
      {isEdit && detail.error ? (
        <Notice tone="error" title={tr('Content unavailable')}>
          {t('backendSilent')}{' '}
          <button
            type="button"
            className="admin-button admin-button--secondary"
            onClick={() => void detail.refetch()}
          >
            {t('retry')}
          </button>
        </Notice>
      ) : null}
      {conflict ? (
        <Notice tone="error" title={t('changedElsewhere')}>
          This record was updated after you loaded it. Your changes were not
          applied.{' '}
          <button
            type="button"
            className="admin-button admin-button--secondary"
            onClick={() => {
              setConflict(false)
              void detail.refetch()
            }}
          >
            {t('reloadLatest')}
          </button>
        </Notice>
      ) : null}
      {saved ? <Notice tone="success" title={t('saved')} /> : null}
      {actionError ? (
        <Notice tone="error" title={tr('Action failed')}>
          {actionError}
        </Notice>
      ) : null}
      <ValidationSummary title={tr('There is a problem')} errors={issues} />

      {data ? (
        <p className="admin-meta">
          Status: <StatusBadge status={data.status} />
          {data.publishedAt ? (
            <>
              {' · published '}
              <DateText value={data.publishedAt} withTime />
            </>
          ) : null}
          {data.approvalState ? ` · approval: ${data.approvalState}` : ''}
        </p>
      ) : null}

      <div className="grid items-start gap-x-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0">
          {(!isEdit || data) && (
            <form
              id="content-edit-form"
              noValidate
              className="admin-panel"
              onSubmit={(event) => void handleSubmit(event)}
            >
              <TextField
                id="title"
                label={t('title')}
                defaultValue={data?.title}
                error={issues.find((issue) => issue.field === 'title')?.message}
              />
              <TextField
                id="slug"
                label={t('slug')}
                defaultValue={data?.slug}
                error={issues.find((issue) => issue.field === 'slug')?.message}
              />
              {isEdit ? (
                <p className="muted">
                  Locale: <strong>{data?.locale}</strong>{' '}
                  {tr('(fixed after creation)')}
                </p>
              ) : (
                <SelectField
                  id="locale"
                  label="Locale"
                  defaultValue="en"
                  options={[
                    { value: 'en', label: 'English' },
                    { value: 'fa', label: 'فارسی' },
                  ]}
                />
              )}
              <SelectField
                id="status"
                label={t('status')}
                defaultValue={data?.status ?? 'draft'}
                options={metadataStatusOptions(data?.status)}
              />

              {formFields.map((spec) => (
                <SchemaField
                  key={spec.key}
                  spec={spec}
                  value={data?.fields[spec.key]}
                />
              ))}

              {!isEdit ? (
                <p className="m-0">
                  <button
                    type="submit"
                    className="admin-button"
                    disabled={busy}
                  >
                    {busy ? t('saving') : t('save')}
                  </button>
                </p>
              ) : null}
            </form>
          )}

          {isEdit && data && entity === 'lesson' ? (
            <RepoSourceNote lessonId={data.id} />
          ) : null}

          {isEdit && data && entitySupportsStory(entity) ? (
            <StorySection
              entity={entity}
              contentId={data.id}
              contentLocale={data.locale}
              contentUpdatedAt={data.updatedAt}
              currentStoryId={
                typeof data.fields?.storyId === 'number'
                  ? (data.fields.storyId as number)
                  : null
              }
              onChanged={() => void detail.refetch()}
            />
          ) : null}

          {isEdit && data ? (
            <FamilyEditor
              entity={entity}
              content={data}
              saving={busy}
              onValues={(values) => {
                familyValues.current = { id: data.id, values }
              }}
              onSaved={() => void detail.refetch()}
            />
          ) : null}

          {isEdit && data ? (
            <p className="mt-6">
              <button
                type="submit"
                form="content-edit-form"
                className="admin-button"
                disabled={busy}
              >
                {busy ? t('saving') : t('save')}
              </button>
            </p>
          ) : null}
        </div>

        {isEdit && data ? (
          <aside className="min-w-0" aria-label={tr('Publishing and history')}>
            <LifecycleSection
              currentStatus={data.status}
              busy={busy}
              approvalBlocked={approvalBlocked}
              onTransition={runTransition}
            />
            {entitySupportsPreview(entity) ? (
              <PreviewLinkSection entity={entity} contentId={data.id} />
            ) : null}
            <InlineAccessCard entity={entity} content={data} />
            <HistorySection
              busy={busy}
              revisions={revisions}
              createRevision={createRevision}
              restoreRevision={restoreRevision}
            />
          </aside>
        ) : null}
      </div>
    </main>
  )
}
