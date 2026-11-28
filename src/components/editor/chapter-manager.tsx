import { useCallback, useEffect, useState } from 'react'
import {
  createChapter,
  deleteChapter,
  listChapters,
  reorderChapters,
  updateChapter,
  type ChapterOut,
} from '@/lib/api/learning'

/** Course chapters: add, rename, reorder and delete (Learning plan A-L01).
 * A chapter can be deleted only when no lesson points at it. */
export function ChapterManager({ courseId }: { courseId: number }) {
  const [chapters, setChapters] = useState<ChapterOut[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState({ slug: '', title: '' })

  const run = useCallback(
    async (job: () => Promise<ChapterOut[] | void>) => {
      setBusy(true)
      setError('')
      try {
        const next = await job()
        setChapters(next ?? (await listChapters(courseId)))
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        setBusy(false)
      }
    },
    [courseId],
  )

  useEffect(() => {
    void run(() => listChapters(courseId))
  }, [courseId, run])

  const move = (index: number, delta: number) => {
    const ids = chapters.map((c) => c.id)
    const target = index + delta
    if (target < 0 || target >= ids.length) return
    ;[ids[index], ids[target]] = [ids[target], ids[index]]
    void run(() => reorderChapters(courseId, ids))
  }

  return (
    <fieldset className="chapter-manager">
      <legend>Chapters</legend>
      {chapters.length ? (
        <ol>
          {chapters.map((ch, i) => (
            <li key={ch.id}>
              <input
                aria-label={`Chapter ${i + 1} title`}
                defaultValue={ch.title}
                dir="auto"
                disabled={busy}
                onBlur={(e) => {
                  const title = e.target.value.trim()
                  if (title && title !== ch.title)
                    void run(
                      async () => void (await updateChapter(ch.id, { title })),
                    )
                }}
              />{' '}
              <code>{ch.slug}</code> · id {ch.id} · {ch.lessonCount} lessons{' '}
              <button
                type="button"
                disabled={busy || i === 0}
                onClick={() => move(i, -1)}
              >
                Up
              </button>{' '}
              <button
                type="button"
                disabled={busy || i === chapters.length - 1}
                onClick={() => move(i, 1)}
              >
                Down
              </button>{' '}
              <button
                type="button"
                disabled={busy || ch.lessonCount > 0}
                title={
                  ch.lessonCount > 0 ? 'Move its lessons first' : undefined
                }
                onClick={() =>
                  void run(async () => void (await deleteChapter(ch.id)))
                }
              >
                Delete
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted">
          No chapters yet. Lessons without a chapter are listed at the end.
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!draft.slug || !draft.title) return
          void run(async () => {
            await createChapter(courseId, draft)
            setDraft({ slug: '', title: '' })
          })
        }}
      >
        <label>
          Slug{' '}
          <input
            value={draft.slug}
            placeholder="ch4"
            dir="ltr"
            onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
          />
        </label>{' '}
        <label>
          Title{' '}
          <input
            value={draft.title}
            dir="auto"
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
        </label>{' '}
        <button type="submit" disabled={busy || !draft.slug || !draft.title}>
          Add chapter
        </button>
      </form>
      {error ? <p role="alert">{error}</p> : null}
    </fieldset>
  )
}
