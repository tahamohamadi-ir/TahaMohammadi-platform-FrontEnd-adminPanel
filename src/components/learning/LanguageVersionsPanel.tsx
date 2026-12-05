import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DualLessonEditor } from '@/components/learning/DualLessonEditor'
import { lessonText } from '@/lib/api/lesson-text'
import {
  checkParity,
  createSibling,
  getTranslation,
  linkTranslation,
  type ParityResult,
  type TranslationInfo,
  type VersionKind,
} from '@/lib/api/learning'

const NAME: Record<string, string> = { fa: 'Persian', en: 'English' }
const other = (locale: string) => (locale === 'fa' ? 'en' : 'fa')

/**
 * Language versions of a course or lesson (Learning v2 phase 2, A2-03):
 * open the other-language version, create it as a draft, or link one that
 * already exists. For lessons, check that both texts have the same steps,
 * boxes and quizzes/widgets in the same order (the bundle parity rules).
 */
export function LanguageVersionsPanel({
  kind,
  id,
}: {
  kind: VersionKind
  id: number
}) {
  const navigate = useNavigate()
  const [info, setInfo] = useState<TranslationInfo | null>(null)
  const [target, setTarget] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [parity, setParity] = useState<ParityResult | null>(null)
  const [dual, setDual] = useState(false)

  const load = useCallback(async () => {
    try {
      setInfo(await getTranslation(kind, id))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [kind, id])
  useEffect(() => {
    void load()
  }, [load])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  if (!info)
    return (
      <fieldset className="lx-versions">
        <legend>Language versions</legend>
        <p role={error ? 'alert' : 'status'}>{error || 'Loading…'}</p>
      </fieldset>
    )

  const otherName = NAME[other(info.locale)] ?? other(info.locale)
  return (
    <fieldset className="lx-versions">
      <legend>Language versions</legend>
      {info.twin ? (
        <p>
          {otherName}: <strong>{info.twin.title}</strong> ({info.twin.status}){' '}
          <Link to={`/content/${kind}/${info.twin.id}`}>open</Link>
        </p>
      ) : (
        <>
          <p>No {otherName} version yet.</p>
          <p>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const created = await createSibling(kind, id)
                  navigate(`/content/${kind}/${created.id}`)
                })
              }
            >
              Create the {otherName} version
            </button>{' '}
            <small>
              {kind === 'lesson'
                ? 'A draft that starts from this text, in the same chapter of the translated course.'
                : 'An empty draft with the same slug.'}
            </small>
          </p>
          {info.candidates.length ? (
            <p>
              <label>
                Or link an existing one{' '}
                <select
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                >
                  <option value="">Choose…</option>
                  {info.candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.slug}, {c.status})
                    </option>
                  ))}
                </select>
              </label>{' '}
              <button
                type="button"
                disabled={busy || !target}
                onClick={() =>
                  void run(async () => {
                    setInfo(await linkTranslation(kind, id, Number(target)))
                    setTarget('')
                  })
                }
              >
                Link
              </button>
            </p>
          ) : null}
        </>
      )}

      {kind === 'lesson' && info.twin ? (
        <div className="lx-versions__parity">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const twin = info.twin!
                const [mine, theirs] = await Promise.all([
                  lessonText(id),
                  lessonText(twin.id),
                ])
                const fa = info.locale === 'fa' ? mine : theirs
                const en = info.locale === 'fa' ? theirs : mine
                setParity(await checkParity(fa, en))
              })
            }
          >
            Check that fa and en match
          </button>{' '}
          <button
            type="button"
            aria-expanded={dual}
            onClick={() => setDual((v) => !v)}
          >
            Edit Persian and English side by side
          </button>
          {dual ? (
            <DualLessonEditor
              ids={
                info.locale === 'fa'
                  ? { fa: id, en: info.twin.id }
                  : { fa: info.twin.id, en: id }
              }
              onClose={() => setDual(false)}
            />
          ) : null}
          {parity ? (
            parity.ok ? (
              <p role="status">
                Both versions have the same steps, boxes and quizzes/widgets.
              </p>
            ) : (
              <ul role="alert" className="lx-versions__issues">
                {parity.issues.map((i, n) => (
                  <li key={n}>
                    {i.locale ? `${i.locale}: ` : ''}
                    {i.line ? `line ${i.line}: ` : ''}
                    {i.message}
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="lx-versions__error">
          {error}
        </p>
      ) : null}
    </fieldset>
  )
}
