import { useState } from 'react'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { DateText } from '@/components/ui/DateText'
import { Link, useSearchParams } from 'react-router-dom'

import {
  Dialog,
  Notice,
  SelectField,
  Table,
  TextField,
} from '@/components/ui/primitives'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useContentList } from '@/lib/api/hooks/useContent'
import { AdminApiError } from '@/lib/api/auth'
import { bulkArchiveContent, bulkPublishContent } from '@/lib/api/content'
import { CONTENT_STATUSES } from '@/lib/api/content'
import { LoadingState } from '@/components/ui/states'
import { useCopy, useTr } from '@/lib/i18n/copy'

const ENTITY_LABELS: Record<string, string> = {
  article: 'Articles',
  series: 'Series',
  'research-topic': 'Research topics',
  'research-statement': 'Research statements',
  project: 'Projects',
  publication: 'Publications',
  book: 'Books',
  talk: 'Talks',
  download: 'Downloads',
  course: 'Courses',
  lesson: 'Lessons',
  collection: 'Collections',
  'creative-work': 'Creative work',
  landing: 'Landings',
  profile: 'Profiles',
}

export function entityLabel(entity: string): string {
  return ENTITY_LABELS[entity] ?? entity
}

/** Content list + filters + pagination (ADMIN-160/170). One generic page for
 * every backend content entity; every row links into the shared editor. */
export function ContentListPage({ entity }: { entity: string }) {
  const tr = useTr()
  const { user } = useAuth()
  const t = useCopy()
  // Filters live in the URL so "back" from a record keeps them.
  const [params, setParams] = useSearchParams()
  const locale = params.get('locale') ?? ''
  const status = params.get('status') ?? ''
  const q = params.get('q') ?? ''
  const isLesson = entity === 'lesson'
  const course = isLesson ? (params.get('course') ?? '') : ''
  const page = Math.max(1, Number(params.get('page')) || 1)
  function setParam(key: string, value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(key, value)
        else next.delete(key)
        if (key !== 'page') next.delete('page')
        return next
      },
      { replace: true },
    )
  }
  const setPage = (value: number) =>
    setParam('page', value > 1 ? String(value) : '')
  const [selected, setSelected] = useState<number[]>([])
  const [confirmBulk, setConfirmBulk] = useState(false)
  const [bulkMessage, setBulkMessage] = useState<string | null>(null)
  const [bulkError, setBulkError] = useState<string | null>(null)
  const [bulkPending, setBulkPending] = useState(false)
  const [confirmPublish, setConfirmPublish] = useState<
    null | 'selected' | 'all'
  >(null)
  const list = useContentList(entity, {
    locale: locale || undefined,
    status: status || undefined,
    q: q || undefined,
    course: course || undefined,
    page,
    pageSize: 20,
  })
  const courses = useContentList(
    'course',
    { locale: locale || undefined, pageSize: 100 },
    { enabled: isLesson },
  )
  // One option per course slug: fa and en rows share it.
  const courseOptions = [
    ...new Map(
      (courses.data?.items ?? []).map((item) => [item.slug, item.title]),
    ),
  ].map(([value, label]) => ({ value, label }))
  const bulkEnabled = user?.featureFlags?.['admin_bulk_archive'] === true

  const data = list.data
  const totalPages = data
    ? Math.max(1, Math.ceil(data.total / data.pageSize))
    : 1

  function toggleSelected(id: number, checked: boolean) {
    setSelected((current) =>
      checked
        ? [...new Set([...current, id])]
        : current.filter((at) => at !== id),
    )
  }

  async function handlePublish(mode: 'selected' | 'all') {
    setBulkError(null)
    setBulkMessage(null)
    setBulkPending(true)
    let published = 0
    let skipped = 0
    try {
      if (mode === 'selected') {
        for (let at = 0; at < selected.length; at += 100) {
          const result = await bulkPublishContent(entity, {
            ids: selected.slice(at, at + 100),
          })
          published += result.published
          skipped += result.skipped
        }
      } else {
        let afterId = 0
        for (;;) {
          const result = await bulkPublishContent(entity, {
            all: true,
            locale: locale || undefined,
            q: q || undefined,
            afterId,
          })
          published += result.published
          skipped += result.skipped
          setBulkMessage(`Publishing… ${published} published so far.`)
          if (result.done) break
          afterId = result.nextAfterId
        }
      }
      setBulkMessage(
        `Published ${published}; skipped ${skipped}${
          skipped > 0
            ? ' (not publishable: approval needed or invalid state)'
            : ''
        }.`,
      )
      setSelected([])
    } catch (caught) {
      setBulkMessage(null)
      setBulkError(
        (caught instanceof AdminApiError
          ? caught.message
          : 'Bulk publish failed. Try again.') +
          (published > 0
            ? ` ${published} were published before the error.`
            : ''),
      )
    } finally {
      setConfirmPublish(null)
      setBulkPending(false)
      void list.refetch()
    }
  }

  async function handleBulkArchive() {
    setBulkError(null)
    setBulkPending(true)
    try {
      const result = await bulkArchiveContent(entity, {
        ids: selected,
        reason: 'bulk archive from list',
      })
      setBulkMessage(`Archived ${result.archived}; skipped ${result.skipped}.`)
      setSelected([])
      setConfirmBulk(false)
      void list.refetch()
    } catch (caught) {
      setConfirmBulk(false)
      setBulkError(
        caught instanceof AdminApiError
          ? caught.message
          : 'Bulk archive failed. Try again.',
      )
    } finally {
      setBulkPending(false)
    }
  }

  return (
    <main className="page">
      <h1>{entityLabel(entity)}</h1>
      <p>
        <Link className="admin-button" to={`/content/${entity}/new`}>
          New {entityLabel(entity).replace(/s$/, '').toLowerCase()}
        </Link>
      </p>

      <div className="admin-filter-bar">
        <TextField
          id="content-search"
          label={t('search')}
          value={q}
          onChange={(value) => setParam('q', value)}
        />
        <SelectField
          id="content-locale"
          label={t('locale')}
          value={locale}
          onChange={(value) => setParam('locale', value)}
          options={[
            { value: '', label: t('allLocales') },
            { value: 'en', label: 'English' },
            { value: 'fa', label: 'فارسی' },
          ]}
        />
        <SelectField
          id="content-status"
          label={t('status')}
          value={status}
          onChange={(value) => setParam('status', value)}
          options={[
            { value: '', label: t('allStatuses') },
            ...CONTENT_STATUSES.map((value) => ({ value, label: value })),
          ]}
        />
        {isLesson ? (
          <SelectField
            id="content-course"
            label={t('course')}
            value={course}
            onChange={(value) => setParam('course', value)}
            options={[{ value: '', label: t('allCourses') }, ...courseOptions]}
          />
        ) : null}
      </div>

      {list.isPending ? (
        <LoadingState label={t('loading')} variant="table" />
      ) : null}

      {list.error ? (
        <Notice tone="error" title={t('listUnavailable')}>
          {t('backendSilent')}{' '}
          <button
            type="button"
            className="admin-button admin-button--secondary"
            onClick={() => void list.refetch()}
          >
            {t('retry')}
          </button>
        </Notice>
      ) : null}

      {bulkMessage ? <p role="status">{bulkMessage}</p> : null}
      {bulkError ? (
        <Notice tone="error" title={tr('Bulk action failed')}>
          {bulkError}
        </Notice>
      ) : null}
      {!list.error ? (
        <p className="flex flex-wrap items-center gap-2">
          {data ? (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                aria-label={tr('Select all rows on this page')}
                checked={
                  data.items.length > 0 &&
                  data.items.every((row) => selected.includes(row.id))
                }
                onChange={(event) => {
                  const ids = data.items.map((row) => row.id)
                  setSelected((current) =>
                    event.currentTarget.checked
                      ? [...new Set([...current, ...ids])]
                      : current.filter((at) => !ids.includes(at)),
                  )
                }}
              />
              {t('selectPage')}
            </label>
          ) : null}
          <button
            type="button"
            className="admin-button"
            disabled={selected.length === 0 || bulkPending}
            onClick={() => setConfirmPublish('selected')}
          >
            {t('publishSelected')} ({selected.length})
          </button>
          <button
            type="button"
            className="admin-button admin-button--secondary"
            disabled={bulkPending || course !== ''}
            title={
              course
                ? tr(
                    'Publishing all drafts ignores the course filter. Select rows instead.',
                  )
                : undefined
            }
            onClick={() => setConfirmPublish('all')}
          >
            {t('publishAllDrafts')}
          </button>
          {bulkEnabled ? (
            <button
              type="button"
              className="admin-button admin-button--secondary"
              disabled={selected.length === 0 || bulkPending}
              onClick={() => setConfirmBulk(true)}
            >
              {t('archiveSelected')} ({selected.length})
            </button>
          ) : null}
        </p>
      ) : null}
      {!bulkEnabled && data ? (
        <p className="muted">
          Bulk archive is disabled on the server (FEATURE_ADMIN_BULK_ARCHIVE);
          archive rows individually.
        </p>
      ) : null}

      {!list.isPending && !list.error && data ? (
        <>
          <Table
            caption={`${entityLabel(entity)} rows`}
            columns={[
              {
                key: 'select',
                header: tr('Select'),
                render: (row: { id: number }) => (
                  <input
                    type="checkbox"
                    aria-label={tr('Select row {id}', { id: row.id })}
                    checked={selected.includes(row.id)}
                    onChange={(event) =>
                      toggleSelected(row.id, event.currentTarget.checked)
                    }
                  />
                ),
              },
              {
                key: 'title',
                header: t('title'),
                render: (row) => (
                  <Link dir="auto" to={`/content/${entity}/${row.id}`}>
                    {row.title} ({row.locale})
                  </Link>
                ),
              },
              {
                key: 'slug',
                header: t('slug'),
                render: (row) => <span dir="ltr">{row.slug}</span>,
              },
              ...(isLesson
                ? [
                    {
                      key: 'course',
                      header: t('course'),
                      render: (row: { courseTitle?: string | null }) => (
                        <span dir="auto">{row.courseTitle ?? '—'}</span>
                      ),
                    },
                  ]
                : []),
              {
                key: 'status',
                header: t('status'),
                render: (row) => <StatusBadge status={row.status} />,
              },
              {
                key: 'updatedAt',
                header: t('updated'),
                render: (row) => <DateText value={row.updatedAt} withTime />,
              },
            ]}
            rows={data.items}
            rowKey={(row) => row.id}
            emptyMessage={`No ${entityLabel(entity).toLowerCase()} yet.`}
          />
          <div className="admin-pagination">
            <button
              type="button"
              className="admin-button admin-button--secondary"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              {t('previousPage')}
            </button>
            <span>
              Page {data.page} of {totalPages} ({data.total} rows)
            </span>
            <button
              type="button"
              className="admin-button admin-button--secondary"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              {t('nextPage')}
            </button>
          </div>
        </>
      ) : null}

      <Dialog
        title={
          confirmPublish === 'all'
            ? tr('Publish all drafts?')
            : tr('Publish selected rows?')
        }
        open={confirmPublish !== null}
        onClose={() => setConfirmPublish(null)}
      >
        <p>
          {confirmPublish === 'all'
            ? `Every draft and review ${entityLabel(entity).toLowerCase()} row${
                locale ? ` in ${locale}` : ''
              }${q ? ` matching "${q}"` : ''} will be published, across all pages. Rows that need owner approval are skipped and reported.`
            : `${selected.length} row(s) will be published. Rows that need owner approval or are in a state that cannot publish are skipped and reported.`}
        </p>
        <button
          type="button"
          className="admin-button"
          disabled={bulkPending}
          onClick={() => confirmPublish && void handlePublish(confirmPublish)}
        >
          {bulkPending ? tr('Publishing…') : tr('Confirm publish')}
        </button>
      </Dialog>

      <Dialog
        title={tr('Archive selected rows?')}
        open={confirmBulk}
        onClose={() => setConfirmBulk(false)}
      >
        <p>
          {selected.length} row(s) will move to archived. Invalid transitions
          are skipped by the backend and reported.
        </p>
        <button
          type="button"
          className="admin-button"
          disabled={bulkPending}
          onClick={() => void handleBulkArchive()}
        >
          {tr('Confirm archive')}
        </button>
      </Dialog>
    </main>
  )
}
