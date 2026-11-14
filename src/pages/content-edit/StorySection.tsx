import { useState } from 'react'
import { Notice, TextField } from '@/components/ui/primitives'
import { StoryEditor } from '@/components/editor/StoryEditor'
import { AdminApiError } from '@/lib/api/auth'
import { fetchCompositionDetail } from '@/lib/api/composition'
import { useCompositionDraft } from '@/lib/composition/useCompositionDraft'
import { useUpdateContent } from '@/lib/api/hooks/useContent'
import { LoadingState } from '@/components/ui/states'

/** Story selection/edit/preview for story-bearing entities (PU-09-host).
 * Attaching writes `fields.storyId` through the existing content update with
 * `If-Match`; the backend owns kind (`story` only) and exact-locale checks.
 * Block editing reuses the PU-09-editor `StoryEditor` against the
 * PU-09-transport composition adapters. Existing metadata and revision
 * workflow above is untouched. */
export function StorySection({
  entity,
  contentId,
  contentLocale,
  contentUpdatedAt,
  currentStoryId,
  onChanged,
}: {
  entity: string
  contentId: number
  contentLocale: string
  contentUpdatedAt: string
  currentStoryId: number | null
  onChanged: () => void
}) {
  const update = useUpdateContent(entity)
  const [input, setInput] = useState(
    currentStoryId ? String(currentStoryId) : '',
  )
  const [notice, setNotice] = useState<{
    tone: 'success' | 'error'
    text: string
  } | null>(null)
  const [attaching, setAttaching] = useState(false)

  async function handleAttach(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice(null)
    const parsed = Number(input.trim())
    if (!Number.isInteger(parsed) || parsed <= 0) {
      setNotice({ tone: 'error', text: 'Enter a story id (positive integer).' })
      return
    }
    setAttaching(true)
    try {
      const story = await fetchCompositionDetail(parsed)
      if (story.kind !== 'story') {
        setNotice({
          tone: 'error',
          text: `Composition ${parsed} is a “${story.kind}” page, not a story.`,
        })
        return
      }
      if (story.locale !== contentLocale) {
        setNotice({
          tone: 'error',
          text: `Story locale “${story.locale}” must match the content locale “${contentLocale}”.`,
        })
        return
      }
      await update.mutateAsync({
        id: contentId,
        payload: { fields: { storyId: parsed } },
        ifMatch: contentUpdatedAt,
      })
      setNotice({ tone: 'success', text: `Story ${parsed} attached.` })
      onChanged()
    } catch (error) {
      setNotice({
        tone: 'error',
        text:
          error instanceof AdminApiError
            ? error.kind === 'conflict'
              ? 'Changed elsewhere — reload and try again.'
              : error.message
            : 'Attaching the story failed. Try again.',
      })
    } finally {
      setAttaching(false)
    }
  }

  async function handleDetach() {
    setNotice(null)
    setAttaching(true)
    try {
      await update.mutateAsync({
        id: contentId,
        payload: { fields: { storyId: null } },
        ifMatch: contentUpdatedAt,
      })
      setInput('')
      setNotice({ tone: 'success', text: 'Story detached.' })
      onChanged()
    } catch (error) {
      setNotice({
        tone: 'error',
        text:
          error instanceof AdminApiError
            ? error.kind === 'conflict'
              ? 'Changed elsewhere — reload and try again.'
              : error.message
            : 'Detaching the story failed. Try again.',
      })
    } finally {
      setAttaching(false)
    }
  }

  return (
    <section aria-labelledby="story-section-title">
      <h2 id="story-section-title">Story</h2>
      {notice ? (
        <Notice
          tone={notice.tone === 'error' ? 'error' : 'success'}
          title={
            notice.tone === 'error' ? 'Story action failed' : 'Story updated'
          }
        >
          {notice.text}
        </Notice>
      ) : null}
      {currentStoryId === null ? (
        <p className="muted">
          No story attached. Attach a story-kind composition in “{contentLocale}
          ”.
        </p>
      ) : (
        <StoryAttachedEditor
          key={currentStoryId}
          storyId={currentStoryId}
          onDetached={handleDetach}
          detaching={attaching}
        />
      )}
      <form onSubmit={(event) => void handleAttach(event)}>
        <TextField
          id="story-id"
          label="Story id"
          type="text"
          value={input}
          onChange={setInput}
          description="Numeric id of a story-kind composition with the same locale."
        />
        <p>
          <button
            type="submit"
            className="admin-button admin-button--secondary"
            disabled={attaching || update.isPending}
          >
            {attaching ? 'Attaching…' : 'Attach story'}
          </button>
        </p>
      </form>
    </section>
  )
}

function StoryAttachedEditor({
  storyId,
  onDetached,
  detaching,
}: {
  storyId: number
  onDetached: () => void
  detaching: boolean
}) {
  const {
    detail,
    page,
    schema,
    draft,
    change,
    save,
    resolveConflict,
    saveState,
    autosaveState,
    conflictDetail,
    serverError,
  } = useCompositionDraft(storyId, 'story')
  const [editing, setEditing] = useState(false)

  if (detail.isPending) {
    return <LoadingState label="Loading attached story…" variant="form" />
  }
  if (detail.error || !page) {
    return (
      <Notice tone="error" title="Attached story unavailable">
        The story {storyId} did not answer.{' '}
        <button
          type="button"
          className="admin-button admin-button--secondary"
          onClick={() => void detail.refetch()}
        >
          Retry
        </button>
      </Notice>
    )
  }

  return (
    <div>
      <p>
        Attached story: <strong>{page.title}</strong> (id {page.id},{' '}
        {page.locale}, {page.status}
        {page.publishedAt ? `, published ${page.publishedAt}` : ''})
      </p>
      <p>
        <button
          type="button"
          className="admin-button admin-button--secondary"
          onClick={() => setEditing((value) => !value)}
        >
          {editing ? 'Hide block editor' : 'Edit blocks'}
        </button>{' '}
        <button
          type="button"
          className="admin-button admin-button--secondary"
          disabled={detaching}
          onClick={onDetached}
        >
          Detach story
        </button>
      </p>
      {editing ? (
        <StoryEditor
          page={page}
          schema={schema}
          sections={draft}
          onChange={change}
          onSave={() => void save()}
          saveState={saveState}
          autosaveState={autosaveState}
          conflictDetail={conflictDetail}
          serverError={serverError}
          onResolveConflict={(choice) => void resolveConflict(choice)}
        />
      ) : null}
    </div>
  )
}
