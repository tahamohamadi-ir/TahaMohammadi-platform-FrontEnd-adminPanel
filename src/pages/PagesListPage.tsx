import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { Notice, SelectField, TextField } from '@/components/ui/primitives'
import { LoadingState } from '@/components/ui/states'
import {
  fetchCompositionDetail,
  updateComposition,
  type CompositionListItemOut,
} from '@/lib/api/composition'
import {
  useCompositionList,
  useCreateComposition,
} from '@/lib/api/hooks/useComposition'
import { AdminApiError } from '@/lib/api/auth'
import {
  groupPages,
  pageKey,
  pageSlugFromKey,
  type PageLocale as Locale,
} from '@/lib/composition/pages'
import { toDraftSections } from '@/lib/composition/useCompositionDraft'

const LOCALES = ['fa', 'en'] as const
const LOCALE_LABEL: Record<Locale, string> = { fa: 'فارسی', en: 'English' }
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  review: 'In review',
  published: 'Published',
  archived: 'Archived',
}

/** Public pages: one row per slug with a Persian and an English version.
 * Each version is a composition page (kind `page`) edited in the page builder. */
export function PagesListPage() {
  const navigate = useNavigate()
  const pages = useCompositionList({ kind: 'page', pageSize: 100 })
  const create = useCreateComposition()
  const [slug, setSlug] = useState('')
  const [title, setTitle] = useState('')
  const [locale, setLocale] = useState<Locale>('fa')
  const [formError, setFormError] = useState<string | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)

  const groups = groupPages(pages.data?.items ?? [])

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    if (!SLUG_RE.test(slug)) {
      setFormError('Use lowercase letters, digits and hyphens only.')
      return
    }
    if (!title.trim()) {
      setFormError('Enter a page title.')
      return
    }
    try {
      const created = await create.mutateAsync({
        key: pageKey(slug, locale),
        locale,
        title: title.trim(),
        kind: 'page',
        status: 'draft',
      })
      navigate(`/pages/${created.id}`)
    } catch (error) {
      setFormError(
        error instanceof AdminApiError
          ? error.message
          : 'Creating the page failed. Try again.',
      )
    }
  }

  /** New draft in `target`, with the sections of the existing `source` page.
   * Record references are cleared because record ids differ per locale. */
  async function copyTo(source: CompositionListItemOut, target: Locale) {
    const targetKey = pageKey(
      pageSlugFromKey(source.key, source.locale),
      target,
    )
    setBusyKey(targetKey)
    setFormError(null)
    try {
      const detail = await fetchCompositionDetail(source.id)
      const created = await create.mutateAsync({
        key: targetKey,
        locale: target,
        title: source.title,
        kind: 'page',
        status: 'draft',
      })
      const sections = toDraftSections(detail).map((section) => ({
        ...section,
        blocks: section.blocks?.map((block) => ({
          ...block,
          settings:
            'records' in (block.settings ?? {})
              ? { ...block.settings, records: [] }
              : block.settings,
        })),
      }))
      await updateComposition(created.id, { sections }, created.updatedAt)
      navigate(`/pages/${created.id}`)
    } catch (error) {
      setFormError(
        error instanceof AdminApiError
          ? error.message
          : 'Copying the page failed. Try again.',
      )
    } finally {
      setBusyKey(null)
    }
  }

  return (
    <main className="page">
      <h1>Pages</h1>
      <p className="muted">
        Every public page is a list of sections you can add, reorder, hide and
        edit. Each page has a Persian and an English version.
      </p>

      {pages.isPending ? (
        <LoadingState label="Loading pages…" variant="table" />
      ) : null}
      {pages.error ? (
        <Notice tone="error" title="Pages unavailable">
          The backend did not answer.{' '}
          <button
            type="button"
            className="admin-button admin-button--secondary"
            onClick={() => void pages.refetch()}
          >
            Retry
          </button>
        </Notice>
      ) : null}

      {pages.data ? (
        groups.length === 0 ? (
          <Notice tone="info" title="No pages yet">
            Create the first page below, or run the seed_pages command to add
            the starter home, about and contact pages as drafts.
          </Notice>
        ) : (
          <table className="admin-table">
            <caption>Public pages</caption>
            <thead>
              <tr>
                <th scope="col">Page</th>
                {LOCALES.map((code) => (
                  <th scope="col" key={code}>
                    {LOCALE_LABEL[code]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map((group) => {
                const existing = LOCALES.map((code) => group.byLocale[code])
                  .filter(Boolean)
                  .at(0)
                return (
                  <tr key={group.slug}>
                    <th scope="row">{group.slug}</th>
                    {LOCALES.map((code) => {
                      const item = group.byLocale[code]
                      if (item) {
                        return (
                          <td key={code}>
                            <Link to={`/pages/${item.id}`}>Edit</Link>{' '}
                            <span className="muted">
                              {STATUS_LABEL[item.status] ?? item.status}
                            </span>
                          </td>
                        )
                      }
                      const key = pageKey(group.slug, code)
                      return (
                        <td key={code}>
                          {existing ? (
                            <button
                              type="button"
                              className="admin-button admin-button--secondary"
                              disabled={busyKey !== null}
                              onClick={() => void copyTo(existing, code)}
                            >
                              {busyKey === key
                                ? 'Copying…'
                                : `Create from ${existing.locale === 'fa' ? 'Persian' : 'English'}`}
                            </button>
                          ) : null}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        )
      ) : null}

      <form onSubmit={(event) => void handleCreate(event)} noValidate>
        <h2>New page</h2>
        <TextField
          id="page-slug"
          label="Address"
          description="Shown in the web address, for example now or uses. Lowercase letters, digits and hyphens."
          value={slug}
          onChange={setSlug}
        />
        <TextField
          id="page-title"
          label="Title"
          value={title}
          onChange={setTitle}
        />
        <SelectField
          id="page-locale"
          label="Language"
          value={locale}
          onChange={(value) => setLocale(value as Locale)}
          options={LOCALES.map((code) => ({
            value: code,
            label: LOCALE_LABEL[code],
          }))}
        />
        {formError ? (
          <Notice tone="error" title="Could not create the page">
            {formError}
          </Notice>
        ) : null}
        <button
          type="submit"
          className="admin-button"
          disabled={create.isPending}
        >
          {create.isPending ? 'Creating…' : 'Create page'}
        </button>
      </form>
    </main>
  )
}
