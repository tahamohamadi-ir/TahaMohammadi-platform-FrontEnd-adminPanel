import { useEffect, useState } from 'react'
import { getLessonLearning } from '@/lib/api/learning'
import { repoLink } from '@/lib/repo-link'
import './repo-source-note.css'

/**
 * Courses repo sync: a lesson whose course is synced from the courses
 * repository must be edited there, since every sync overwrites its text.
 * Shows nothing for lessons that are edited here.
 */
export function RepoSourceNote({
  lessonId,
  source,
}: {
  lessonId?: number
  /** Known already; skips the request. */
  source?: string
}) {
  const [repo, setRepo] = useState(source ?? '')

  useEffect(() => {
    if (source !== undefined || !lessonId) return
    let live = true
    getLessonLearning(lessonId).then(
      (d) => live && setRepo(d.contentRepo ?? ''),
      () => undefined,
    )
    return () => {
      live = false
    }
  }, [lessonId, source])

  if (!repo) return null
  const link = repoLink(repo)
  return (
    <p role="note" className="repo-source-note">
      <strong>This lesson's text comes from the courses repository</strong>{' '}
      {link ? (
        <a href={link.href} target="_blank" rel="noreferrer">
          {link.label}
        </a>
      ) : (
        <code>{repo}</code>
      )}
      . Edit it there: the next sync after a merge replaces any change made
      here. Reviewing and publishing still happen here.
    </p>
  )
}
