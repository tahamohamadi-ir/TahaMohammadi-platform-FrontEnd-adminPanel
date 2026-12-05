import { Fragment, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  commitImport,
  previewImport,
  type BundleIssue,
  type ImportAction,
  type ImportReport,
} from '@/lib/api/learning'
import './learning-import.css'

/** "Import chapter" for a course (Learning v2 plan A1-01): paste or pick an
 * LMD Bundle v2 file, check it on the server, then save it as drafts in both
 * languages. Nothing is published here. */

const ACTION_LABEL: Record<ImportAction, string> = {
  create: 'New',
  update: 'Update',
  unchanged: 'No change',
  blocked: 'Blocked (published)',
}

function IssueList({
  issues,
  onLine,
}: {
  issues: BundleIssue[]
  onLine: (line: number) => void
}) {
  return (
    <ul className="lx-import__issues">
      {issues.map((issue, i) => (
        <li key={`${issue.code}-${i}`}>
          <code>{issue.code}</code>
          {issue.locale ? ` [${issue.locale}]` : ''}{' '}
          {issue.line ? (
            <button
              type="button"
              className="lx-import__line"
              onClick={() => onLine(issue.line as number)}
            >
              line {issue.line}
            </button>
          ) : null}{' '}
          {issue.message}
        </li>
      ))}
    </ul>
  )
}

export function LearningImportPanel({ courseId }: { courseId: number }) {
  const area = useRef<HTMLTextAreaElement>(null)
  const [text, setText] = useState('')
  const [report, setReport] = useState<ImportReport | null>(null)
  const [checkedText, setCheckedText] = useState('')
  const [accept, setAccept] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const warnings =
    report?.lessons.reduce((n, l) => n + l.warnings.length, 0) ?? 0
  const blocked = report?.lessons.some((l) => l.action === 'blocked') ?? false
  const canCommit =
    !!report &&
    report.ok &&
    !blocked &&
    checkedText === text &&
    (warnings === 0 || accept)

  const jumpTo = (line: number) => {
    const el = area.current
    if (!el) return
    const lines = el.value.split('\n')
    const start =
      lines.slice(0, line - 1).join('\n').length + (line > 1 ? 1 : 0)
    el.focus()
    el.setSelectionRange(start, start + (lines[line - 1]?.length ?? 0))
    const lineHeight = el.scrollHeight / Math.max(lines.length, 1)
    el.scrollTop = Math.max(0, (line - 4) * lineHeight)
  }

  async function run(step: 'preview' | 'commit') {
    setBusy(true)
    setError('')
    try {
      const result =
        step === 'preview'
          ? await previewImport(courseId, text)
          : await commitImport(courseId, text, accept)
      let next = result.report
      const committed = step === 'commit' && result.status === 200
      if (committed) {
        // Re-check so the table carries the new lesson ids for the edit links.
        const fresh = await previewImport(courseId, text)
        next = { ...fresh.report, committed: result.report.committed }
      }
      setReport(next)
      setCheckedText(text)
      setSaved(committed)
      if (step === 'preview') setAccept(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  async function pickFile(file: File | undefined) {
    if (!file) return
    setText(await file.text())
    setReport(null)
    setSaved(false)
  }

  return (
    <fieldset className="lx-import">
      <legend>Import chapter (LMD bundle v2)</legend>
      <p className="muted">
        Paste a bundle or pick a <code>.txt</code> file, check it, then save it
        as drafts in Persian and English. Publishing stays in each lesson.
      </p>
      <p>
        <label htmlFor={`lx-import-file-${courseId}`}>Bundle file</label>{' '}
        <input
          id={`lx-import-file-${courseId}`}
          type="file"
          accept=".txt,.md,text/plain"
          onChange={(e) => void pickFile(e.target.files?.[0])}
        />
      </p>
      <label htmlFor={`lx-import-text-${courseId}`}>Bundle text</label>
      <textarea
        ref={area}
        id={`lx-import-text-${courseId}`}
        className="lx-import__text"
        dir="auto"
        rows={14}
        spellCheck={false}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setSaved(false)
        }}
      />
      <p className="lx-import__actions">
        <button
          type="button"
          className="admin-button admin-button--secondary"
          disabled={busy || !text.trim()}
          onClick={() => void run('preview')}
        >
          {busy ? 'Working…' : 'Check'}
        </button>
        {report && warnings > 0 && report.ok && !blocked ? (
          <label>
            <input
              type="checkbox"
              checked={accept}
              onChange={(e) => setAccept(e.target.checked)}
            />{' '}
            I have read the {warnings} warning{warnings === 1 ? '' : 's'}
          </label>
        ) : null}
        <button
          type="button"
          className="admin-button"
          disabled={busy || !canCommit}
          onClick={() => void run('commit')}
        >
          Save as drafts
        </button>
      </p>
      {checkedText !== text && report ? (
        <p className="muted">The text changed since the check — check again.</p>
      ) : null}
      {error ? (
        <p role="alert" className="lx-import__error">
          {error}
        </p>
      ) : null}
      {saved ? (
        <p role="status" className="lx-import__ok">
          Saved as drafts: {report?.committed?.lessons ?? 0} lessons,{' '}
          {report?.committed?.chapters ?? 0} chapters.
        </p>
      ) : null}
      {report ? (
        <div aria-live="polite">
          <p role="status">
            {report.ok
              ? blocked
                ? 'No errors, but some lessons are published — revert them to draft first.'
                : 'No errors.'
              : 'The bundle has errors.'}
          </p>
          {report.errors.length ? (
            <IssueList issues={report.errors} onLine={jumpTo} />
          ) : null}
          {report.chapters.length ? (
            <p>
              Chapters:{' '}
              {report.chapters
                .map((c) => `${c.slug} (${ACTION_LABEL[c.action]})`)
                .join(', ')}
            </p>
          ) : null}
          <table className="lx-import__table">
            <thead>
              <tr>
                <th scope="col">Lesson</th>
                <th scope="col">Chapter</th>
                <th scope="col">Action</th>
                <th scope="col">Errors</th>
                <th scope="col">Warnings</th>
                <th scope="col">Edit</th>
              </tr>
            </thead>
            <tbody>
              {report.lessons.map((lesson) => {
                const expanded = open === lesson.slug
                const issues = [...lesson.errors, ...lesson.warnings]
                return (
                  <Fragment key={lesson.slug}>
                    <tr data-action={lesson.action}>
                      <td>
                        <button
                          type="button"
                          className="lx-import__row"
                          aria-expanded={expanded}
                          disabled={!issues.length}
                          onClick={() => setOpen(expanded ? null : lesson.slug)}
                        >
                          {lesson.slug}
                        </button>
                      </td>
                      <td>{lesson.chapter}</td>
                      <td>
                        <span
                          className={`lx-import__action lx-import__action--${lesson.action}`}
                        >
                          {ACTION_LABEL[lesson.action]}
                        </span>
                      </td>
                      <td>{lesson.errors.length}</td>
                      <td>{lesson.warnings.length}</td>
                      <td>
                        {Object.entries(lesson.locales)
                          .filter(([, ref]) => ref.id)
                          .map(([loc, ref]) => (
                            <Link key={loc} to={`/content/lesson/${ref.id}`}>
                              {loc}{' '}
                            </Link>
                          ))}
                      </td>
                    </tr>
                    {expanded ? (
                      <tr>
                        <td colSpan={6}>
                          <IssueList issues={issues} onLine={jumpTo} />
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </fieldset>
  )
}
