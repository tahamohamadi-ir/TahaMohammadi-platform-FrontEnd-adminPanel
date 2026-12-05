import { textOf } from '@/components/editor/research-fields'

/** A labelled select bound to one structured field key. */
export function FieldSelect({
  id,
  label,
  fieldKey,
  fields,
  onChange,
  options,
  disabled,
  description,
}: {
  id: string
  label: string
  fieldKey: string
  fields: Record<string, unknown>
  onChange: (key: string, value: unknown) => void
  options: { value: string; label: string }[]
  disabled?: boolean
  description?: string
}) {
  return (
    <p>
      <label htmlFor={id}>{label}</label>
      <br />
      <select
        id={id}
        value={textOf(fields[fieldKey]) || options[0]?.value}
        disabled={disabled}
        onChange={(event) => onChange(fieldKey, event.target.value)}
        aria-describedby={description ? `${id}-hint` : undefined}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {description ? (
        <span id={`${id}-hint`} className="muted">
          {' '}
          {description}
        </span>
      ) : null}
    </p>
  )
}
