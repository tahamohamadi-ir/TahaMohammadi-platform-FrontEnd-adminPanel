import { useEffect, useMemo, useRef, useState } from 'react'
import { LessonPreview, type PreviewTheme } from './lesson-preview'
import { useLxSite } from './use-lx-site'
import { WidgetBuilder } from './widget-builder'
import { snippetGroups, type Snippet } from '@/lib/lmd-snippets'
import { fenceAt } from '@/lib/widget-form'
import 'katex/dist/katex.min.css'
import './lesson-text-editor.css'

/** Used when the site's registry cannot be loaded (Learning plan §4 forms). */
const FALLBACK: Snippet[] = [
  { label: 'Step', text: '\n## Step title\n\n' },
  {
    label: 'Definition',
    text: '\n:::definition[Definition]\nText with $x$.\n:::\n',
  },
  { label: 'Theorem', text: '\n:::theorem[Theorem]\n\n:::\n' },
  { label: 'Intuition', text: '\n:::intuition\n\n:::\n' },
  { label: 'Trap', text: '\n:::pitfall\n\n:::\n' },
  { label: 'Summary', text: '\n:::summary\n- \n:::\n' },
  {
    label: 'Quiz',
    text: '\n```quiz\nid: q-new\ntype: mcq\nprompt: "?"\nchoices: ["A", "B"]\nanswer: 0\n```\n',
  },
]

export function LessonTextEditor({
  inputId,
  value,
  onChange,
  locale = 'fa',
}: {
  inputId: string
  value: string
  onChange: (value: string) => void
  locale?: string
}) {
  const area = useRef<HTMLTextAreaElement>(null)
  const site = useLxSite()
  const lang: 'fa' | 'en' = locale === 'en' ? 'en' : 'fa'
  const [theme, setTheme] = useState<PreviewTheme>('light')
  const [debounced, setDebounced] = useState(value)
  const [builder, setBuilder] = useState<{
    start: number
    end: number
    initial?: { name: string; body: string }
  } | null>(null)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), 400)
    return () => window.clearTimeout(timer)
  }, [value])
  const groups = useMemo(
    () => (site ? snippetGroups(site.contract) : null),
    [site],
  )

  const replace = (start: number, end: number, text: string) => {
    onChange(value.slice(0, start) + text + value.slice(end))
    const el = area.current
    window.requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + text.length, start + text.length)
    })
  }
  const insert = (text: string) => {
    const el = area.current
    replace(
      el?.selectionStart ?? value.length,
      el?.selectionEnd ?? value.length,
      text,
    )
  }
  const openBuilder = () => {
    const pos = area.current?.selectionStart ?? value.length
    const fence = fenceAt(value, pos)
    const known = site?.contract.widgets.some((w) => w.name === fence?.name)
    setBuilder(
      fence && known
        ? {
            start: fence.start,
            end: fence.end,
            initial: { name: fence.name, body: fence.body },
          }
        : { start: pos, end: area.current?.selectionEnd ?? pos },
    )
  }

  return (
    <div className="lmd-editor">
      <div className="lmd-editor__tools" role="toolbar" aria-label="Insert">
        <button type="button" onClick={() => insert('\n## Step title\n\n')}>
          Step
        </button>
        {groups
          ? groups.map((g) => (
              <select
                key={g.label}
                aria-label={`Insert ${g.label.toLowerCase()}`}
                value=""
                onChange={(e) => {
                  const s = g.items[Number(e.target.value)]
                  if (s) insert(s.text)
                }}
              >
                <option value="">{g.label}…</option>
                {g.items.map((s, i) => (
                  <option key={s.label} value={i}>
                    {s.label}
                  </option>
                ))}
              </select>
            ))
          : FALLBACK.slice(1).map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => insert(s.text)}
              >
                {s.label}
              </button>
            ))}
        <button
          type="button"
          onClick={openBuilder}
          disabled={!site}
          title="Insert a widget, or edit the widget at the caret"
        >
          Widget builder…
        </button>
        <span className="lmd-editor__spacer" />
        <label className="lmd-editor__theme">
          Preview{' '}
          <select
            value={theme}
            onChange={(e) => setTheme(e.target.value as PreviewTheme)}
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
      </div>
      {builder && site ? (
        <WidgetBuilder
          widgets={site.contract.widgets}
          initial={builder.initial}
          onCancel={() => setBuilder(null)}
          onSubmit={(fence) => {
            const lead = builder.initial
              ? ''
              : builder.start > 0 && value[builder.start - 1] !== '\n'
                ? '\n\n'
                : '\n'
            replace(builder.start, builder.end, lead + fence)
            setBuilder(null)
          }}
        />
      ) : null}
      <div className="lmd-editor__panes">
        <textarea
          ref={area}
          id={inputId}
          className="lmd-editor__source"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={24}
          dir="auto"
          spellCheck={false}
        />
        <LessonPreview
          site={site}
          source={debounced}
          locale={lang}
          theme={theme}
        />
      </div>
    </div>
  )
}
