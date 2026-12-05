import { useCallback, useEffect, useState } from 'react'
import {
  createChapter,
  deleteChapter,
  listChapters,
  reorderChapters,
  getTranslation,
  updateChapter,
  type ChapterOut,
  type VersionOut,
} from '@/lib/api/learning'

const NAME: Record<string, string> = { fa: 'Persian', en: 'English' }

interface Twin {
  course: VersionOut
  chapters: ChapterOut[]
}

/** The other-language course and its chapters; null when there is none. */
async function loadTwin(courseId: number): Promise<Twin | null> {
  const info = await getTranslation('course', courseId)
  if (!info.twin) return null
  return { course: info.twin, chapters: await listChapters(info.twin.id) }
}

/** Course chapters: add, rename, reorder and delete (Learning plan A-L01).
 * A chapter can be deleted only when no lesson points at it. Chapters pair
 * across languages by slug; the other-language column shows each pair or
 * creates the missing chapter in the translated course (Learning v2 A2-04). */
export function ChapterManager({ courseId }: { courseId: number }) {
  const [chapters, setChapters] = useState<ChapterOut[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState({ slug: '', title: '' })
  const [twin, setTwin] = useState<Twin | null | undefined>(undefined)

  const refreshTwin = useCallback(async () => {
    try {
      setTwin(await loadTwin(courseId))
    } catch {
      setTwin(undefined) // the column simply stays hidden
    }
  }, [courseId])
  useEffect(() => {
    void refreshTwin()
  }, [refreshTwin])

  const twinBySlug = new Map(twin?.chapters.map((c) => [c.slug, c]) ?? [])
  const missing = twin ? chapters.filter((c) => !twinBySlug.has(c.slug)) : []
  const otherName = twin ? (NAME[twin.course.locale] ?? twin.course.locale) : ''
  const createInTwin = (list: ChapterOut[]) =>
    void run(async () => {
      for (const ch of list)
        await createChapter(twin!.course.id, {
          slug: ch.slug,
          title: ch.title,
          summary: ch.summary,
          sourceRef: ch.sourceRef,
          position: ch.position,
        })
      await refreshTwin()
    })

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
              {twin ? (
                <span className="chapter-manager__twin">
                  {' '}
                  · {otherName}:{' '}
                  {twinBySlug.has(ch.slug) ? (
                    <span title={twinBySlug.get(ch.slug)!.title}>
                      ✓ {twinBySlug.get(ch.slug)!.title}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      title={`Create "${ch.slug}" in the ${otherName} course; translate its title there.`}
                      onClick={() => createInTwin([ch])}
                    >
                      Create
                    </button>
                  )}
                </span>
              ) : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted">
          No chapters yet. Lessons without a chapter are listed at the end.
        </p>
      )}
      {twin === null ? (
        <p className="muted admin-small">
          This course has no other-language version yet; create or link it under
          Language versions.
        </p>
      ) : null}
      {twin && missing.length > 1 ? (
        <p>
          <button
            type="button"
            disabled={busy}
            onClick={() => createInTwin(missing)}
          >
            Create the {missing.length} missing {otherName} chapters
          </button>
        </p>
      ) : null}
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
