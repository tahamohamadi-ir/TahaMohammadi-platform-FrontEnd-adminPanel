import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { FieldInput } from '@/components/editor/StoryEditor'
import { validateStoryDraft } from '@/components/editor/story-validation'
import { Notice } from '@/components/ui/primitives'
import { LoadingState } from '@/components/ui/states'
import type {
  CompositionSchemaOut,
  CompositionSectionUpdateIn,
} from '@/lib/api/composition'
import { useCompositionDraft } from '@/lib/composition/useCompositionDraft'

const AUTOSAVE_MS = 1200
/** Section types that may appear once per page (mirrors the backend rule). */
const SINGLETONS = ['page_meta', 'page_hero']

/** One-line help shown in the section picker. */
const SECTION_HELP: Record<string, string> = {
  page_meta: 'Search engine title, description and share image.',
  page_hero: 'The opening: headline, intro, buttons and the question panel.',
  featured_work: 'A list of chosen projects, with an optional area filter.',
  domains: 'Research interests as short columns.',
  focus_areas: 'A simple list of focus areas.',
  journey: 'Experience and education timeline.',
  journey_path: 'Interactive story timeline across career and research stages.',
  publications_list: 'Chosen publications, talks, and optional featured book.',
  writing_list: 'Latest articles.',
  education_showcase:
    'Dynamic courses and roadmaps showcase hydrated from live learning data.',
  rich_text: 'A block of text.',
  pull_quote: 'A highlighted quotation.',
  media_split: 'An image next to text.',
  cta_band: 'A closing call to action.',
  contact_links: 'Email and profile links from the site settings.',
}

type Spec = NonNullable<CompositionSchemaOut['blockTypes']>[number]

function move<T>(items: T[], from: number, to: number): T[] {
  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

function blockOf(section: CompositionSectionUpdateIn) {
  return section.blocks?.[0]
}

/** First readable value of a section, for its collapsed summary. */
function summaryOf(section: CompositionSectionUpdateIn): string {
  const settings = blockOf(section)?.settings ?? {}
  for (const key of ['title', 'heading', 'seoTitle', 'body', 'lead']) {
    const value = settings[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

/** Page builder (kind `page`): a list of sections, each with one block whose
 * fields come from the server's schema. Edits autosave as a draft; the
 * Publish button publishes explicitly. Reuses the story editor's field
 * inputs and the shared draft/conflict hook. */
export function PageBuilderPage() {
  const params = useParams()
  const pageId = Number(params.id)
  const {
    detail,
    page,
    schema,
    draft,
    dirty,
    change,
    save,
    resolveConflict,
    saveState,
    autosaveState,
    conflictDetail,
    serverError,
  } = useCompositionDraft(pageId, 'page', {
    saveErrorMessage: 'Saving the page failed. Try again.',
    goneMessage: 'The page is no longer available. Reload the page.',
  })
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const [confirmPublish, setConfirmPublish] = useState(false)
  const [picker, setPicker] = useState('')
  const saveRef = useRef(save)
  saveRef.current = save

  const issues = validateStoryDraft(draft, schema)
  const blocked =
    issues.length > 0 ||
    saveState === 'conflict' ||
    saveState === 'error' ||
    saveState === 'saving'

  // Autosave as a draft after a quiet period, only for a valid, idle draft.
  useEffect(() => {
    if (!dirty || blocked) return
    const timer = window.setTimeout(() => void saveRef.current(), AUTOSAVE_MS)
    return () => window.clearTimeout(timer)
  }, [dirty, blocked, draft])

  if (!Number.isInteger(pageId) || pageId <= 0) {
    return (
      <main className="page">
        <Notice tone="error" title="Page not found">
          This address does not point to a page.
        </Notice>
      </main>
    )
  }
  if (detail.isPending) {
    return (
      <main className="page">
        <LoadingState label="Loading page…" variant="form" />
      </main>
    )
  }
  if (detail.error || !page) {
    return (
      <main className="page">
        <Notice tone="error" title="Page unavailable">
          The page did not load.{' '}
          <button
            type="button"
            className="admin-button admin-button--secondary"
            onClick={() => void detail.refetch()}
          >
            Retry
          </button>
        </Notice>
      </main>
    )
  }

  const specs: Spec[] = schema?.blockTypes ?? []
  const specFor = (type: string) => specs.find((spec) => spec.type === type)
  const usedSingletons = new Set(
    draft
      .map((section) => blockOf(section)?.blockType)
      .filter((type): type is string => !!type && SINGLETONS.includes(type)),
  )
  const dir = page.locale === 'fa' ? 'rtl' : 'ltr'

  function patchBlock(
    index: number,
    update: (settings: Record<string, unknown>) => Record<string, unknown>,
  ) {
    change(
      draft.map((section, i) =>
        i === index
          ? {
              ...section,
              blocks: (section.blocks ?? []).map((block, bi) =>
                bi === 0
                  ? { ...block, settings: update(block.settings ?? {}) }
                  : block,
              ),
            }
          : section,
      ),
    )
  }

  function setField(index: number, key: string, value: unknown) {
    patchBlock(index, (settings) => {
      const next = { ...settings }
      if (value === null || value === '') delete next[key]
      else next[key] = value
      return next
    })
  }

  function addSection(type: string) {
    if (!type) return
    change([
      ...draft,
      {
        layout: '1col',
        ratio: '',
        enabled: true,
        blocks: [{ blockType: type, enabled: true, settings: {} }],
      },
    ])
    setOpenIndex(draft.length)
    setPicker('')
  }

  function duplicate(index: number) {
    const source = draft[index]
    change([
      ...draft.slice(0, index + 1),
      JSON.parse(JSON.stringify(source)) as CompositionSectionUpdateIn,
      ...draft.slice(index + 1),
    ])
    setOpenIndex(index + 1)
  }

  async function publish() {
    setConfirmPublish(false)
    await save('published')
  }

  const statusText =
    page.status === 'published' && !dirty ? 'Published' : 'Draft'
  const saving = saveState === 'saving'

  return (
    <main className="page" dir={dir}>
      <p>
        <Link to="/pages">← All pages</Link>
      </p>
      <h1>
        {page.title} <span className="muted">({page.locale})</span>
      </h1>
      <p className="muted">
        Status: <strong>{statusText}</strong>
        {page.status === 'published'
          ? ' — changes are saved as a draft until you publish again.'
          : ' — changes are saved as a draft.'}
      </p>
      <p role="status" aria-live="polite" className="muted">
        {autosaveState === 'dirty' ? 'Unsaved changes.' : null}
        {autosaveState === 'saving' ? 'Saving…' : null}
        {autosaveState === 'saved' ? 'All changes saved.' : null}
      </p>

      {saveState === 'conflict' ? (
        <Notice tone="warning" title="Changed elsewhere">
          {conflictDetail ??
            'This page was updated after you opened it. Your edits were not applied.'}{' '}
          <button
            type="button"
            className="admin-button admin-button--secondary"
            onClick={() => void resolveConflict('theirs')}
          >
            Reload latest
          </button>{' '}
          <button
            type="button"
            className="admin-button admin-button--secondary"
            disabled={issues.length > 0}
            onClick={() => void resolveConflict('mine')}
          >
            Save mine on top
          </button>
        </Notice>
      ) : null}
      {saveState === 'error' && serverError ? (
        <Notice tone="error" title="Could not save">
          {serverError}
        </Notice>
      ) : null}
      {issues.length > 0 ? (
        <Notice tone="warning" title="Complete these fields before saving">
          <ul>
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </Notice>
      ) : null}

      <p>
        <button
          type="button"
          className="admin-button admin-button--secondary"
          disabled={blocked || !dirty}
          onClick={() => void save()}
        >
          Save draft
        </button>{' '}
        {confirmPublish ? (
          <>
            <span>Publish this page to the public site?</span>{' '}
            <button
              type="button"
              className="admin-button"
              onClick={() => void publish()}
            >
              Yes, publish
            </button>{' '}
            <button
              type="button"
              className="admin-button admin-button--secondary"
              onClick={() => setConfirmPublish(false)}
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            type="button"
            className="admin-button"
            disabled={issues.length > 0 || saving || saveState === 'conflict'}
            onClick={() => setConfirmPublish(true)}
          >
            Publish
          </button>
        )}
      </p>

      {draft.length === 0 ? (
        <Notice tone="info" title="This page has no sections">
          Add the first section below.
        </Notice>
      ) : null}

      <ol className="page-builder__list">
        {draft.map((section, index) => {
          const block = blockOf(section)
          const type = block?.blockType ?? ''
          const spec = specFor(type)
          const label = spec?.labelFa ?? type
          const open = openIndex === index
          const summary = summaryOf(section)
          const required = spec?.required ?? []
          return (
            <li
              key={index}
              className="page-builder__section"
              aria-label={`Section ${index + 1}: ${label}`}
            >
              <h2>
                {index + 1}. {label}
                {summary ? <span className="muted"> — {summary}</span> : null}
                {section.enabled === false ? (
                  <span className="muted"> (hidden)</span>
                ) : null}
              </h2>
              <p>
                <button
                  type="button"
                  className="admin-button admin-button--secondary"
                  aria-expanded={open}
                  onClick={() => setOpenIndex(open ? null : index)}
                >
                  {open ? 'Close' : 'Edit'}
                </button>{' '}
                <button
                  type="button"
                  aria-label={`Move section ${index + 1} up`}
                  disabled={index === 0 || saving}
                  onClick={() => change(move(draft, index, index - 1))}
                >
                  ↑
                </button>{' '}
                <button
                  type="button"
                  aria-label={`Move section ${index + 1} down`}
                  disabled={index === draft.length - 1 || saving}
                  onClick={() => change(move(draft, index, index + 1))}
                >
                  ↓
                </button>{' '}
                <label>
                  <input
                    type="checkbox"
                    checked={section.enabled !== false}
                    onChange={(event) =>
                      change(
                        draft.map((s, i) =>
                          i === index
                            ? { ...s, enabled: event.target.checked }
                            : s,
                        ),
                      )
                    }
                  />{' '}
                  Show on the site
                </label>{' '}
                <button
                  type="button"
                  aria-label={`Duplicate section ${index + 1}`}
                  disabled={SINGLETONS.includes(type)}
                  onClick={() => duplicate(index)}
                >
                  Duplicate
                </button>{' '}
                <button
                  type="button"
                  aria-label={`Remove section ${index + 1}`}
                  onClick={() => {
                    change(draft.filter((_, i) => i !== index))
                    setOpenIndex(null)
                  }}
                >
                  Remove
                </button>
              </p>
              {open && block ? (
                spec ? (
                  <div>
                    {(spec.fields ?? []).map((field) => {
                      const inputId = `page-s${index}-${field.key}`
                      return (
                        <div
                          key={field.key}
                          className="story-editor__field-wrapper"
                        >
                          <label htmlFor={inputId}>
                            {field.label}
                            {required.includes(field.key) ? ' (required)' : ''}
                          </label>
                          <br />
                          <FieldInput
                            spec={field}
                            inputId={inputId}
                            settings={block.settings ?? {}}
                            locale={page.locale}
                            blockType={type}
                            value={(block.settings ?? {})[field.key]}
                            onChange={(value) =>
                              setField(index, field.key, value)
                            }
                          />
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="muted">
                    No field schema for “{type}”. The server validates it on
                    save.
                  </p>
                )
              ) : null}
            </li>
          )
        })}
      </ol>

      <p>
        <label htmlFor="page-add-section">Add a section</label>{' '}
        <select
          id="page-add-section"
          value={picker}
          onChange={(event) => addSection(event.target.value)}
        >
          <option value="">Choose a section…</option>
          {specs.map((spec) => (
            <option
              key={spec.type}
              value={spec.type}
              disabled={usedSingletons.has(spec.type)}
            >
              {spec.labelFa} — {SECTION_HELP[spec.type] ?? spec.type}
            </option>
          ))}
        </select>
      </p>
    </main>
  )
}
