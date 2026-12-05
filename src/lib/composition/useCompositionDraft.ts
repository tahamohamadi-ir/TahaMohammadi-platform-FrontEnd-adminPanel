import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type {
  StoryAutosaveState,
  StorySaveState,
} from '@/components/editor/StoryEditor'
import { AdminApiError } from '@/lib/api/auth'
import {
  fetchCompositionSchema,
  type CompositionDetailOut,
  type CompositionSectionUpdateIn,
} from '@/lib/api/composition'
import {
  useCompositionDetail,
  useUpdateComposition,
} from '@/lib/api/hooks/useComposition'

/** Server detail → the editable section document the PUT accepts. */
export function toDraftSections(
  page: CompositionDetailOut | undefined,
): CompositionSectionUpdateIn[] {
  return (page?.sections ?? []).map((section) => ({
    layout: section.layout,
    ratio: section.ratio,
    enabled: section.enabled,
    blocks: (section.blocks ?? []).map((block) => ({
      blockType: block.blockType,
      enabled: block.enabled,
      settings: { ...(block.settings ?? {}) },
    })),
  }))
}

export interface CompositionDraftOptions {
  /** Shown when a save fails for a reason the server did not explain. */
  saveErrorMessage?: string
  /** Shown when the composition disappeared while a conflict was resolved. */
  goneMessage?: string
}

/** Draft, save and conflict handling for one composition page.
 *
 * Shared by the story editor inside a content record and by the page builder.
 * Saving sends the whole section document with `If-Match`; a 409 surfaces as
 * a conflict the user resolves by keeping their draft or taking the server's.
 * Edits to a published composition are saved as a draft unless the caller
 * asks to publish, so the live version only changes on an explicit publish.
 */
export function useCompositionDraft(
  pageId: number,
  kind: 'story' | 'page',
  options: CompositionDraftOptions = {},
) {
  const {
    saveErrorMessage = 'Saving the story failed. Try again.',
    goneMessage = 'The story is no longer available. Reload the page.',
  } = options
  const detail = useCompositionDetail(pageId)
  const schema = useQuery({
    queryKey: ['composition', 'schema', kind],
    queryFn: () => fetchCompositionSchema(kind),
  })
  const mutation = useUpdateComposition(pageId)
  const [sections, setSections] = useState<CompositionSectionUpdateIn[] | null>(
    null,
  )
  const [dirty, setDirty] = useState(false)
  const [autosaveOutcome, setAutosaveOutcome] = useState<'idle' | 'saved'>(
    'idle',
  )
  const [conflictDetail, setConflictDetail] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const editGeneration = useRef(0)

  const page = detail.data
  const draft = sections ?? toDraftSections(page)

  function payloadFor(
    sectionsToSave: CompositionSectionUpdateIn[],
    status?: 'draft' | 'published',
  ) {
    if (status === 'published') {
      return { sections: sectionsToSave, status: 'published' as const }
    }
    if (page?.status === 'published') {
      return { sections: sectionsToSave, status: 'draft' as const }
    }
    return { sections: sectionsToSave }
  }

  function reportFailure(error: unknown) {
    if (error instanceof AdminApiError && error.kind === 'conflict') {
      setConflictDetail(error.message)
      return
    }
    setServerError(
      error instanceof AdminApiError ? error.message : saveErrorMessage,
    )
  }

  function change(next: CompositionSectionUpdateIn[]) {
    editGeneration.current += 1
    setSections(next)
    setDirty(true)
    setAutosaveOutcome('idle')
  }

  /** Returns true when the server accepted the save. */
  async function save(status?: 'draft' | 'published'): Promise<boolean> {
    if (!page) return false
    const generation = editGeneration.current
    setConflictDetail(null)
    setServerError(null)
    try {
      const updated = await mutation.mutateAsync({
        payload: payloadFor(draft, status),
        ifMatch: page.updatedAt,
      })
      // The user kept typing while the request was in flight: keep their
      // newer draft and let the next autosave send it.
      if (editGeneration.current !== generation) return true
      setSections(toDraftSections(updated))
      setDirty(false)
      setAutosaveOutcome('saved')
      return true
    } catch (error) {
      reportFailure(error)
      return false
    }
  }

  async function resolveConflict(choice: 'mine' | 'theirs') {
    if (choice === 'theirs' || !page) {
      const refetched = await detail.refetch()
      setSections(refetched.data ? toDraftSections(refetched.data) : null)
      setDirty(false)
      setAutosaveOutcome('idle')
      setConflictDetail(null)
      return
    }
    setConflictDetail(null)
    const refetched = await detail.refetch()
    const fresh = refetched.data
    if (!fresh) {
      setServerError(goneMessage)
      return
    }
    try {
      const updated = await mutation.mutateAsync({
        payload: payloadFor(draft),
        ifMatch: fresh.updatedAt,
      })
      setSections(toDraftSections(updated))
      setDirty(false)
      setAutosaveOutcome('saved')
    } catch (error) {
      reportFailure(error)
    }
  }

  const saveState: StorySaveState = mutation.isPending
    ? 'saving'
    : conflictDetail
      ? 'conflict'
      : serverError
        ? 'error'
        : !dirty
          ? 'saved'
          : 'idle'
  const autosaveState: StoryAutosaveState = mutation.isPending
    ? 'saving'
    : dirty
      ? 'dirty'
      : autosaveOutcome === 'saved'
        ? 'saved'
        : 'idle'

  return {
    detail,
    page,
    schema: schema.data ?? null,
    draft,
    dirty,
    change,
    save,
    resolveConflict,
    saveState,
    autosaveState,
    conflictDetail,
    serverError,
  }
}
