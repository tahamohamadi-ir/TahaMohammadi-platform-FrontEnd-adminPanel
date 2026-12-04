import { useCallback, useEffect, useRef, useState } from 'react'
import { LessonPreview } from '@/components/editor/lesson-preview'
import { RepoSourceNote } from '@/components/learning/RepoSourceNote'
import { useLxSite } from '@/components/editor/use-lx-site'
import { AdminApiError } from '@/lib/api/auth'
import {
  fetchCompositionDetail,
  updateComposition,
  type CompositionDetailOut,
} from '@/lib/api/composition'
import { fetchContentDetail } from '@/lib/api/content'
import { checkParity, type ParityResult } from '@/lib/api/learning'
import {
  headingStarts,
  mapScroll,
  storyText,
  withStoryText,
} from '@/lib/dual-editor'
import './dual-editor.css'

type Lang = 'fa' | 'en'
const LANGS: Lang[] = ['fa', 'en']
const NAME: Record<Lang, string> = { fa: 'Persian', en: 'English' }

interface Side {
  lessonId: number
  page: CompositionDetailOut
  text: string
  saved: string
}

async function loadSide(lessonId: number): Promise<Side> {
  const detail = await fetchContentDetail('lesson', lessonId)
  const storyId = Number((detail.fields as Record<string, unknown>)?.storyId)
  if (!storyId)
    throw new Error(
      `Lesson ${lessonId} has no story yet; attach one on its own page first.`,
    )
  const page = await fetchCompositionDetail(storyId)
  const text = storyText(page) ?? ''
  return { lessonId, page, text, saved: text }
}

/** Pixel top of each step heading inside a textarea, plus its scroll height. */
function headingTops(ta: HTMLTextAreaElement, text: string): number[] {
  const cs = getComputedStyle(ta)
  const div = document.createElement('div')
  const copy = [
    'fontFamily',
    'fontSize',
    'fontWeight',
    'lineHeight',
    'letterSpacing',
    'wordSpacing',
    'tabSize',
    'paddingTop',
    'paddingRight',
    'paddingBottom',
    'paddingLeft',
    'direction',
    'textAlign',
  ] as const
  for (const p of copy) div.style[p] = cs[p]
  Object.assign(div.style, {
    position: 'absolute',
    visibility: 'hidden',
    top: '0',
    left: '-9999px',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word',
    boxSizing: 'border-box',
    border: '0',
    width: `${ta.clientWidth}px`,
  })
  const marks: HTMLSpanElement[] = []
  let last = 0
  for (const start of headingStarts(text)) {
    div.append(document.createTextNode(text.slice(last, start)))
    const mark = document.createElement('span')
    marks.push(mark)
    div.append(mark)
    last = start
  }
  div.append(document.createTextNode(text.slice(last)))
  document.body.append(div)
  const tops = marks.map((m) => m.offsetTop)
  div.remove()
  return [...tops, ta.scrollHeight]
}

const stepTitles = (text: string) =>
  headingStarts(text).map((s) =>
    text
      .slice(s, text.indexOf('\n', s) < 0 ? undefined : text.indexOf('\n', s))
      .replace(/^##\s+/, '')
      .trim(),
  )

/**
 * Side-by-side fa | en lesson editor (Learning v2 A2-02). Both texts load
 * from their stories; scrolling one keeps the same step in view in the
 * other; a bar shows whether steps, boxes and widgets still match; each
 * language saves to its own story with the usual conflict check.
 */
export function DualLessonEditor({
  ids,
  onClose,
}: {
  ids: Record<Lang, number>
  onClose: () => void
}) {
  const site = useLxSite()
  const [sides, setSides] = useState<Partial<Record<Lang, Side>>>({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [parity, setParity] = useState<ParityResult | null>(null)
  const [sync, setSync] = useState(true)
  const [preview, setPreview] = useState<'' | Lang>('')
  const areas = useRef<Partial<Record<Lang, HTMLTextAreaElement | null>>>({})
  const tops = useRef<Partial<Record<Lang, number[]>>>({})
  const leader = useRef<Lang | null>(null)

  useEffect(() => {
    let live = true
    Promise.all([loadSide(ids.fa), loadSide(ids.en)]).then(
      ([fa, en]) => live && setSides({ fa, en }),
      (e) => live && setError(e instanceof Error ? e.message : String(e)),
    )
    return () => {
      live = false
    }
  }, [ids.fa, ids.en])

  const fa = sides.fa?.text
  const en = sides.en?.text
  const dirty = LANGS.some(
    (l) => sides[l] && sides[l]!.text !== sides[l]!.saved,
  )

  // Parity bar: re-checked shortly after typing stops.
  useEffect(() => {
    if (fa === undefined || en === undefined) return
    const timer = window.setTimeout(() => {
      checkParity(fa, en).then(setParity, () => setParity(null))
    }, 800)
    return () => window.clearTimeout(timer)
  }, [fa, en])

  const measure = useCallback(() => {
    for (const l of LANGS) {
      const ta = areas.current[l]
      if (ta && sides[l]) tops.current[l] = headingTops(ta, sides[l]!.text)
    }
  }, [sides])
  useEffect(() => {
    const timer = window.setTimeout(measure, 200)
    window.addEventListener('resize', measure)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('resize', measure)
    }
  }, [measure])

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const onScroll = (from: Lang) => {
    if (!sync || (leader.current && leader.current !== from)) return
    const to: Lang = from === 'fa' ? 'en' : 'fa'
    const a = areas.current[from]
    const b = areas.current[to]
    const ta = tops.current[from]
    const tb = tops.current[to]
    if (!a || !b || !ta || !tb) return
    leader.current = from
    b.scrollTop = mapScroll(ta, tb, a.scrollTop)
    window.requestAnimationFrame(() => {
      leader.current = null
    })
  }

  const goToStep = (i: number) => {
    measure()
    for (const l of LANGS) {
      const ta = areas.current[l]
      const t = tops.current[l]
      if (ta && t && i < t.length - 1) ta.scrollTop = t[i]
    }
  }

  const save = async (langs: Lang[]) => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      for (const l of langs) {
        const side = sides[l]
        if (!side || side.text === side.saved) continue
        const page = await updateComposition(
          side.page.id,
          withStoryText(side.page, side.text),
          side.page.updatedAt,
        )
        setSides((prev) => ({
          ...prev,
          [l]: { ...prev[l]!, page, saved: side.text },
        }))
      }
      setNotice('Saved.')
    } catch (e) {
      setError(
        e instanceof AdminApiError && e.kind === 'conflict'
          ? 'This text was changed elsewhere (perhaps in the story editor below). Copy your edits, then close and reopen this editor.'
          : e instanceof Error
            ? e.message
            : String(e),
      )
    } finally {
      setBusy(false)
    }
  }

  if (!sides.fa || !sides.en)
    return (
      <div className="dual-editor">
        <p role={error ? 'alert' : 'status'}>
          {error || 'Loading both texts…'}
        </p>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
    )

  const steps = stepTitles(sides.fa.text)
  const enSteps = stepTitles(sides.en.text)
  return (
    <div className="dual-editor">
      <RepoSourceNote lessonId={ids.fa} />
      <div className="dual-editor__bar" role="toolbar" aria-label="fa and en">
        <label>
          <input
            type="checkbox"
            checked={sync}
            onChange={(e) => setSync(e.target.checked)}
          />{' '}
          Sync scrolling
        </label>
        {steps.length ? (
          <select
            aria-label="Go to step"
            value=""
            onChange={(e) => goToStep(Number(e.target.value))}
          >
            <option value="">Go to step…</option>
            {steps.map((t, i) => (
              <option key={i} value={i}>
                {i + 1}. {t}
                {enSteps[i] ? ` · ${enSteps[i]}` : ''}
              </option>
            ))}
          </select>
        ) : null}
        <label>
          Preview{' '}
          <select
            value={preview}
            onChange={(e) => setPreview(e.target.value as '' | Lang)}
          >
            <option value="">Off</option>
            <option value="fa">Persian</option>
            <option value="en">English</option>
          </select>
        </label>
        <span className="dual-editor__spacer" />
        <button
          type="button"
          disabled={busy || !dirty}
          onClick={() => void save(LANGS)}
        >
          Save both
        </button>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>

      <div
        className="dual-editor__parity"
        data-ok={parity ? String(parity.ok) : undefined}
        role="status"
      >
        {!parity
          ? 'Checking that both languages match…'
          : parity.ok
            ? `Both languages match: ${steps.length} steps, same boxes and widgets.`
            : `${parity.issues.length} problem${parity.issues.length > 1 ? 's' : ''}: ` +
              parity.issues
                .slice(0, 4)
                .map(
                  (i) =>
                    `${i.locale ? `${i.locale} ` : ''}${i.line ? `line ${i.line}: ` : ''}${i.message}`,
                )
                .join(' · ')}
      </div>

      <div className="dual-editor__cols">
        {LANGS.map((l) => {
          const side = sides[l]!
          const changed = side.text !== side.saved
          return (
            <div key={l} className="dual-editor__col">
              <div className="dual-editor__head">
                <strong>{NAME[l]}</strong>
                <small>
                  story {side.page.id}
                  {changed ? ' · unsaved' : ''}
                </small>
                <button
                  type="button"
                  disabled={busy || !changed}
                  onClick={() => void save([l])}
                >
                  Save {NAME[l]}
                </button>
              </div>
              <textarea
                ref={(el) => {
                  areas.current[l] = el
                }}
                aria-label={`${NAME[l]} lesson text`}
                className="dual-editor__text"
                dir={l === 'fa' ? 'rtl' : 'ltr'}
                lang={l}
                spellCheck={false}
                value={side.text}
                onScroll={() => onScroll(l)}
                onChange={(e) => {
                  const text = e.target.value
                  setSides((prev) => ({ ...prev, [l]: { ...prev[l]!, text } }))
                }}
              />
            </div>
          )
        })}
      </div>

      {error ? (
        <p role="alert" className="dual-editor__error">
          {error}
        </p>
      ) : null}
      {notice ? <p role="status">{notice}</p> : null}

      {preview ? (
        <div className="dual-editor__preview">
          <LessonPreview
            site={site}
            source={sides[preview]!.text}
            locale={preview}
            theme="light"
          />
        </div>
      ) : null}
    </div>
  )
}
