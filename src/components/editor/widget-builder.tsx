import { useMemo, useState } from 'react'
import type { LxWidget } from '@/lib/lx-site'
import {
  formFields,
  fromText,
  missing,
  readFence,
  toText,
  writeFence,
  type FormField,
} from '@/lib/widget-form'

/**
 * Widget builder (Learning v2 P2-04): a form generated from the widget's
 * schema in the site registry. It inserts a new ```widget fence or, when the
 * caret was inside one, edits it in place. Matrices are typed one row per
 * line ("1, 2"), vectors as "2, 1"; complex fields stay YAML.
 */
export function WidgetBuilder({
  widgets,
  initial,
  onSubmit,
  onCancel,
}: {
  widgets: LxWidget[]
  /** The fence being edited, if any. */
  initial?: { name: string; body: string }
  onSubmit: (fence: string) => void
  onCancel: () => void
}) {
  const ready = widgets.filter(
    (w) => w.status === 'ready' || w.name === initial?.name,
  )
  const [name, setName] = useState(initial?.name ?? ready[0]?.name ?? '')
  const widget = ready.find((w) => w.name === name)
  const fields = useMemo(
    () => (widget ? formFields(widget.schema) : []),
    [widget],
  )
  const textsFor = (w: LxWidget | undefined, body?: string) => {
    if (!w) return {}
    const source =
      body ?? w.snippet.match(/```widget [\w-]+\n([\s\S]*?)```/)?.[1] ?? ''
    const values = readFence(source)
    return Object.fromEntries(
      formFields(w.schema).map((f) => [f.key, toText(f.kind, values[f.key])]),
    )
  }
  const [texts, setTexts] = useState<Record<string, string>>(() =>
    textsFor(widget, initial?.body),
  )
  const [errors, setErrors] = useState<Record<string, string>>({})

  const choose = (next: string) => {
    setName(next)
    setTexts(textsFor(ready.find((w) => w.name === next)))
    setErrors({})
  }

  const submit = () => {
    if (!widget) return
    const values: Record<string, unknown> = {}
    const errs: Record<string, string> = {}
    for (const f of fields) {
      try {
        values[f.key] = fromText(f.kind, texts[f.key] ?? '')
      } catch (e) {
        errs[f.key] = e instanceof Error ? e.message.split('\n')[0] : 'Invalid'
      }
    }
    // Keys the form does not know about are kept when editing.
    if (initial && initial.name === widget.name) {
      const old = readFence(initial.body)
      for (const k of Object.keys(old))
        if (!fields.some((f) => f.key === k)) values[k] = old[k]
    }
    for (const k of missing(values, widget.schema)) errs[k] ??= 'Required'
    setErrors(errs)
    if (Object.keys(errs).length) return
    onSubmit(writeFence(widget.name, values, widget.schema))
  }

  return (
    <section className="widget-builder" aria-label="Widget builder">
      <div className="widget-builder__head">
        <label>
          Widget{' '}
          <select
            value={name}
            onChange={(e) => choose(e.target.value)}
            disabled={!!initial}
          >
            {ready.map((w) => (
              <option key={w.name} value={w.name}>
                {w.label.en} ({w.name})
              </option>
            ))}
          </select>
        </label>
        <span className="widget-builder__hint">
          {initial
            ? 'Editing the widget at the caret.'
            : 'Inserts at the caret.'}
        </span>
      </div>
      <div className="widget-builder__fields">
        {fields.map((f) => (
          <Field
            key={`${name}-${f.key}`}
            field={f}
            text={texts[f.key] ?? ''}
            error={errors[f.key]}
            onChange={(t) => setTexts((prev) => ({ ...prev, [f.key]: t }))}
          />
        ))}
      </div>
      <div className="widget-builder__actions">
        <button type="button" onClick={submit}>
          {initial ? 'Update widget' : 'Insert widget'}
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </section>
  )
}

const HINT: Partial<Record<FormField['kind'], string>> = {
  matrix: 'One row per line, entries separated by commas.',
  vector: 'Entries separated by commas.',
  list: 'One item per line.',
  yaml: 'YAML.',
  expr: 'TeX; \\var{a} shows a variable declared with :num[…]{#a}.',
}

function Field({
  field,
  text,
  error,
  onChange,
}: {
  field: FormField
  text: string
  error?: string
  onChange: (text: string) => void
}) {
  const id = `wb-${field.key}`
  const multi = ['matrix', 'list', 'yaml', 'expr'].includes(field.kind)
  let input
  if (field.kind === 'boolean')
    input = (
      <input
        id={id}
        type="checkbox"
        checked={text === 'true'}
        onChange={(e) => onChange(e.target.checked ? 'true' : 'false')}
      />
    )
  else if (field.kind === 'enum')
    input = (
      <select id={id} value={text} onChange={(e) => onChange(e.target.value)}>
        <option value="">(default)</option>
        {field.options?.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    )
  else if (multi)
    input = (
      <textarea
        id={id}
        value={text}
        rows={Math.min(10, Math.max(2, text.split('\n').length + 1))}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        dir="auto"
      />
    )
  else
    input = (
      <input
        id={id}
        type={field.kind === 'number' ? 'number' : 'text'}
        value={text}
        onChange={(e) => onChange(e.target.value)}
        dir="auto"
      />
    )
  return (
    <div className="widget-builder__field" data-kind={field.kind}>
      <label htmlFor={id}>
        {field.label}
        {field.required ? ' *' : ''}
      </label>
      {input}
      {HINT[field.kind] ? (
        <small className="widget-builder__hint">{HINT[field.kind]}</small>
      ) : null}
      {error ? (
        <small className="widget-builder__error" role="alert">
          {error}
        </small>
      ) : null}
    </div>
  )
}
