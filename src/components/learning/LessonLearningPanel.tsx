import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminApiError } from '@/lib/api/auth'
import {
  getLessonLearning,
  patchReviewChecks,
  publishPair,
  putLessonLearning,
  type LessonLearning,
  type ReviewChecks,
} from '@/lib/api/learning'
import { BuildStatus } from '@/components/learning/BuildStatus'

/** Lesson learning panel (Learning v2 plan A1-02, A1-03): concepts and
 * prerequisites, the owner's review checklist, and publishing the lesson
 * together with its other-language version. */

const CHECKS: { key: keyof ReviewChecks; label: string }[] = [
  { key: 'solutions', label: 'Solutions checked' },
  { key: 'answers', label: 'Quiz answers checked' },
  { key: 'translation', label: 'Translation checked' },
]

const LOCALE_NAME: Record<string, string> = { fa: 'Persian', en: 'English' }

export function LessonLearningPanel({
  lessonId,
  onPublished,
}: {
  lessonId: number
  onPublished?: () => void
}) {
  const [data, setData] = useState<LessonLearning | null>(null)
  const [concepts, setConcepts] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<'unchecked' | 'single' | null>(null)
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    try {
      const next = await getLessonLearning(lessonId)
      setData(next)
      setConcepts(next.concepts.join(', '))
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }, [lessonId])

  useEffect(() => {
    void load()
  }, [load])

  async function act(job: () => Promise<LessonLearning | void>) {
    setBusy(true)
    setError('')
    try {
      const next = await job()
      if (next) setData(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  if (!data) {
    return (
      <fieldset className="lx-lesson">
        <legend>Learning</legend>
        <p role={error ? 'alert' : 'status'}>{error || 'Loading…'}</p>
      </fieldset>
    )
  }

  const allChecked = CHECKS.every((c) => data.reviewChecks[c.key])
  const twinName = data.twin
    ? (LOCALE_NAME[data.twin.locale] ?? data.twin.locale)
    : ''

  async function publish(confirmSingle: boolean) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await publishPair(lessonId, confirmSingle)
      setConfirm(null)
      setMessage(
        `Published: ${result.lessons.map((l) => LOCALE_NAME[l.locale] ?? l.locale).join(' and ')}.`,
      )
      await load()
      onPublished?.()
    } catch (err) {
      if (err instanceof AdminApiError && err.code === 'PAIR_INCOMPLETE') {
        setConfirm('single')
        setError(err.message)
      } else {
        setError(err instanceof Error ? err.message : String(err))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <fieldset className="lx-lesson">
      <legend>Learning</legend>
      <p>
        <label htmlFor={`lx-concepts-${lessonId}`}>Concepts</label>
        <br />
        <input
          id={`lx-concepts-${lessonId}`}
          value={concepts}
          disabled={busy}
          onChange={(e) => setConcepts(e.target.value)}
          onBlur={() =>
            void act(() =>
              putLessonLearning(lessonId, {
                concepts: concepts
                  .split(/[,\s]+/)
                  .map((c) => c.trim())
                  .filter(Boolean),
              }),
            )
          }
          aria-describedby={`lx-concepts-${lessonId}-hint`}
        />{' '}
        <span id={`lx-concepts-${lessonId}-hint`} className="muted">
          Slugs, separated by commas (for example: minor, cofactor).
        </span>
      </p>
      <p>
        <label htmlFor={`lx-requires-${lessonId}`}>Read first</label>
        <br />
        <select
          id={`lx-requires-${lessonId}`}
          multiple
          size={Math.min(6, Math.max(2, data.courseLessons.length))}
          disabled={busy}
          value={data.requires}
          onChange={(e) => {
            const requires = Array.from(
              e.target.selectedOptions,
              (o) => o.value,
            )
            void act(() => putLessonLearning(lessonId, { requires }))
          }}
        >
          {data.courseLessons.map((l) => (
            <option key={l.slug} value={l.slug}>
              {l.title} ({l.slug})
            </option>
          ))}
        </select>
      </p>

      <fieldset>
        <legend>Review before publishing</legend>
        {CHECKS.map((c) => (
          <label key={c.key} className="lx-lesson__check">
            <input
              type="checkbox"
              checked={data.reviewChecks[c.key]}
              disabled={busy}
              onChange={(e) =>
                void act(async () => {
                  const r = await patchReviewChecks(lessonId, {
                    [c.key]: e.target.checked,
                  })
                  return { ...data, reviewChecks: r.reviewChecks }
                })
              }
            />{' '}
            {c.label}
          </label>
        ))}
      </fieldset>

      <p>
        {data.twin ? (
          <>
            {twinName} version: {data.twin.status}{' '}
            <Link to={`/content/lesson/${data.twin.id}`}>open</Link>
          </>
        ) : (
          'No other-language version.'
        )}
      </p>

      {error ? (
        <p role="alert" className="lx-lesson__error">
          {error}
        </p>
      ) : null}
      {message ? <p role="status">{message}</p> : null}

      {confirm === 'unchecked' ? (
        <div
          role="alertdialog"
          aria-label="Review not finished"
          className="lx-lesson__confirm"
        >
          <p>Not every review box is ticked. Publish anyway?</p>
          <button
            type="button"
            className="admin-button"
            disabled={busy}
            onClick={() => void publish(false)}
          >
            Publish anyway
          </button>{' '}
          <button
            type="button"
            className="admin-button admin-button--secondary"
            onClick={() => setConfirm(null)}
          >
            Cancel
          </button>
        </div>
      ) : null}
      {confirm === 'single' ? (
        <div
          role="alertdialog"
          aria-label="Publish one language"
          className="lx-lesson__confirm"
        >
          <p>Publish only this language?</p>
          <button
            type="button"
            className="admin-button"
            disabled={busy}
            onClick={() => void publish(true)}
          >
            Publish only this language
          </button>{' '}
          <button
            type="button"
            className="admin-button admin-button--secondary"
            onClick={() => setConfirm(null)}
          >
            Cancel
          </button>
        </div>
      ) : null}

      <p>
        <button
          type="button"
          className="admin-button"
          disabled={busy || confirm !== null}
          onClick={() =>
            allChecked ? void publish(false) : setConfirm('unchecked')
          }
        >
          {data.twin ? 'Publish both languages' : 'Publish this lesson'}
        </button>
      </p>
      <BuildStatus />
    </fieldset>
  )
}
