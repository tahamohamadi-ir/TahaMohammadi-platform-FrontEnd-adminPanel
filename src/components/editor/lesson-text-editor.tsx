import { useEffect, useMemo, useRef, useState } from 'react'
import { renderLmdPreview } from '@/lib/lmd-preview'
import 'katex/dist/katex.min.css'
import './lesson-text-editor.css'

/** Snippets inserted at the caret — the LMD v1 forms (Learning plan §4). */
const SNIPPETS: { label: string; text: string }[] = [
  { label: 'Step', text: '\n## Step title\n\n' },
  {
    label: 'Definition',
    text: '\n:::definition[Definition]\nText with $x$.\n:::\n',
  },
  { label: 'Theorem', text: '\n:::theorem[Theorem]\n\n:::\n' },
  { label: 'Intuition', text: '\n:::intuition\n\n:::\n' },
  {
    label: 'Example + solution',
    text: '\n::::example[Example]\nQuestion.\n\n:::solution\n1. First step.\n2. Second step.\n:::\n::::\n',
  },
  { label: 'Trap', text: '\n:::pitfall\n\n:::\n' },
  { label: 'Summary', text: '\n:::summary\n- \n:::\n' },
  {
    label: 'Depth tabs',
    text: '\n::::depth\n:::level[Intuitive]\n\n:::\n:::level[Precise]\n\n:::\n::::\n',
  },
  {
    label: 'Exercise',
    text: '\n::::exercise[Exercise]\n```quiz\nid: q-new\ntype: mcq\nprompt: "?"\nchoices: ["A", "B"]\nanswer: 0\n```\n\n:::hint\n\n:::\n\n:::solution\n\n:::\n::::\n',
  },
  {
    label: 'Numeric quiz',
    text: '\n```quiz\nid: q-num\ntype: vector\nprompt: "?"\nlabels: ["c₁", "c₂"]\nanswer: [1, 2]\n```\n',
  },
  {
    label: 'Cards',
    text: '\n```cards\n- id: c-new\n  kind: why\n  q: "?"\n  a: ""\n```\n',
  },
  {
    label: 'Lines stage',
    text: '\n:::stage\n```widget lines\nid: lines-new\neqs:\n  - [1, 1, 3]\n  - [1, -1, 1]\n```\n:::\n',
  },
  {
    label: 'Vectors stage',
    text: '\n:::stage\n```widget vectors\nid: stage-new\nu: [2, 1]\nv: [-1, 2]\nc: [1, 1]\n```\n:::\n',
  },
]

export function LessonTextEditor({
  inputId,
  value,
  onChange,
}: {
  inputId: string
  value: string
  onChange: (value: string) => void
}) {
  const area = useRef<HTMLTextAreaElement>(null)
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), 300)
    return () => window.clearTimeout(timer)
  }, [value])
  const preview = useMemo(() => renderLmdPreview(debounced), [debounced])

  const insert = (text: string) => {
    const el = area.current
    const start = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? value.length
    onChange(value.slice(0, start) + text + value.slice(end))
    window.requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + text.length, start + text.length)
    })
  }

  return (
    <div className="lmd-editor">
      <div className="lmd-editor__tools" role="toolbar" aria-label="Insert">
        {SNIPPETS.map((s) => (
          <button key={s.label} type="button" onClick={() => insert(s.text)}>
            {s.label}
          </button>
        ))}
      </div>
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
        <div className="lmd-editor__preview" dir="auto" aria-label="Preview">
          {preview.issues.length ? (
            <ul className="lmd-editor__issues" role="alert">
              {preview.issues.map((i) => (
                <li key={`${i.line}-${i.code}`}>
                  line {i.line}: {i.message}
                </li>
              ))}
            </ul>
          ) : null}
          <div dangerouslySetInnerHTML={{ __html: preview.html }} />
        </div>
      </div>
    </div>
  )
}
