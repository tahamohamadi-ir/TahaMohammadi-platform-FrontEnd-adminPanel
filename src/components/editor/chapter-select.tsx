import { useEffect, useState } from 'react'
import { listChapters, type ChapterOut } from '@/lib/api/learning'

/** Chapter picker for a lesson (Learning v2 plan F-04): the chapters of the
 * lesson's course, loaded from the admin API. "No chapter" keeps the lesson
 * at the end of the course outline. Disabled until the lesson has a course. */
export function ChapterSelect({
  id,
  courseId,
  value,
  onChange,
  disabled,
}: {
  id: string
  courseId: number | null
  value: number | null
  onChange: (value: number | null) => void
  disabled?: boolean
}) {
  const [chapters, setChapters] = useState<ChapterOut[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    if (!courseId) {
      setChapters([])
      return
    }
    listChapters(courseId)
      .then((rows) => {
        if (active) {
          setChapters(rows)
          setError('')
        }
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      active = false
    }
  }, [courseId])

  return (
    <p>
      <label htmlFor={id}>Chapter</label>
      <br />
      <select
        id={id}
        value={value ?? ''}
        disabled={disabled || !courseId}
        onChange={(event) =>
          onChange(
            event.target.value === '' ? null : Number(event.target.value),
          )
        }
        aria-describedby={`${id}-hint`}
      >
        <option value="">No chapter</option>
        {chapters.map((ch) => (
          <option key={ch.id} value={ch.id}>
            {ch.position}. {ch.title}
          </option>
        ))}
      </select>
      <span id={`${id}-hint`} className="muted">
        {' '}
        {courseId
          ? error || 'Chapters of this lesson’s course.'
          : 'Set the course first.'}
      </span>
    </p>
  )
}
