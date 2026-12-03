/**
 * Form logic for the widget builder (Learning v2 P2-04): turn a widget's JSON
 * Schema (from the site's registry, contracts/lx-widgets.schema.json) into
 * form fields, convert between field text and YAML values, and find, read
 * and write ```widget fences in lesson text. Pure functions; no React.
 */
import { Document, isScalar, isSeq, parse, visit } from 'yaml'
import type { LxSchema } from '@/lib/lx-site'

export type FieldKind =
  | 'matrix'
  | 'vector'
  | 'list'
  | 'yaml'
  | 'enum'
  | 'boolean'
  | 'number'
  | 'text'
  | 'expr'

export interface FormField {
  key: string
  kind: FieldKind
  required: boolean
  label: string
  options?: string[]
}

const types = (s: LxSchema): string[] =>
  s.type ? ([] as string[]).concat(s.type) : []

export function fieldKind(s: LxSchema): FieldKind {
  const ui = s['x-ui']
  if (ui === 'matrix' || ui === 'vector' || ui === 'list' || ui === 'expr')
    return ui
  if (ui === 'yaml') return 'yaml'
  if (s.enum?.length) return 'enum'
  const t = types(s)
  if (t.length === 1 && t[0] === 'boolean') return 'boolean'
  if (t.length === 1 && (t[0] === 'number' || t[0] === 'integer'))
    return 'number'
  if (t.length === 0 || t.includes('array') || t.includes('object'))
    return 'yaml'
  return 'text'
}

export function formFields(schema: LxSchema): FormField[] {
  const required = new Set(schema.required ?? [])
  return Object.entries(schema.properties ?? {}).map(([key, s]) => ({
    key,
    kind: fieldKind(s),
    required: required.has(key),
    label: s['x-label']?.en ?? key,
    options: s.enum?.map(String),
  }))
}

const NUMBER = /^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i

/** "2" → 2, "1/2" or "a" stay text (the site reads expressions). */
function cell(raw: string): number | string {
  const t = raw.trim()
  return NUMBER.test(t) ? Number(t) : t
}

/** Cells are comma separated; without commas, whitespace separates them. */
const splitCells = (line: string) =>
  line
    .split(line.includes(',') ? ',' : /\s+/)
    .map((c) => c.trim())
    .filter(Boolean)

/** Value → the text shown in its field. */
export function toText(kind: FieldKind, value: unknown): string {
  if (value === undefined || value === null) return ''
  switch (kind) {
    case 'matrix':
      return Array.isArray(value)
        ? value
            .map((row) =>
              Array.isArray(row) ? row.map(String).join(', ') : String(row),
            )
            .join('\n')
        : ''
    case 'vector':
      return Array.isArray(value) ? value.map(String).join(', ') : ''
    case 'list':
      return Array.isArray(value) ? value.map(String).join('\n') : ''
    case 'yaml': {
      const doc = new Document(value)
      flowShortLists(doc)
      return doc.toString().trimEnd()
    }
    case 'boolean':
      return value === true ? 'true' : value === false ? 'false' : ''
    default:
      return String(value)
  }
}

/** Field text → value; undefined when empty. Throws on bad YAML. */
export function fromText(kind: FieldKind, text: string): unknown {
  const t = text.trim()
  if (!t) return undefined
  switch (kind) {
    case 'matrix':
      return t
        .split(/\n|;/)
        .map((line) => splitCells(line).map(cell))
        .filter((row) => row.length)
    case 'vector':
      return splitCells(t.replace(/^\[|\]$/g, '')).map(cell)
    case 'list':
      return t
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
    case 'yaml':
      return parse(t)
    case 'boolean':
      return t === 'true'
    case 'number': {
      const n = Number(t)
      return Number.isFinite(n) ? n : t
    }
    default:
      return text
  }
}

/** Lists of plain values print on one line: `u: [2, 1]`. */
function flowShortLists(doc: Document): void {
  visit(doc, {
    Seq(_, node) {
      if (node.items.every((i) => isScalar(i)) && node.items.length <= 12)
        node.flow = true
      else if (node.items.every((i) => isSeq(i))) node.flow = false
    },
  })
}

export interface Fence {
  /** Offset of the opening ``` line. */
  start: number
  /** Offset just after the closing ``` line (or end of text). */
  end: number
  name: string
  body: string
}

/** The ```widget fence that contains `pos`, if any. */
export function fenceAt(text: string, pos: number): Fence | null {
  const re = /^(`{3,})widget[ \t]+([\w-]+)[^\n]*\n([\s\S]*?)^\1[ \t]*$\n?/gm
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const start = m.index
    const end = start + m[0].length
    // A caret on the line after the closing ``` is outside the fence.
    const inside = pos < end || (pos === end && text[end - 1] !== '\n')
    if (pos >= start && inside) return { start, end, name: m[2], body: m[3] }
    if (start > pos) break
  }
  return null
}

/** Parse a fence body; non-objects become {}. */
export function readFence(body: string): Record<string, unknown> {
  try {
    const v = parse(body)
    return v && typeof v === 'object' && !Array.isArray(v)
      ? (v as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

/** Build a ```widget fence, keys in schema order, empty values dropped. */
export function writeFence(
  name: string,
  values: Record<string, unknown>,
  schema: LxSchema,
): string {
  const order = Object.keys(schema.properties ?? {})
  const keys = [
    ...order.filter((k) => k in values),
    ...Object.keys(values).filter((k) => !order.includes(k)),
  ]
  const obj: Record<string, unknown> = {}
  for (const k of keys)
    if (values[k] !== undefined && values[k] !== '') obj[k] = values[k]
  const doc = new Document(obj)
  flowShortLists(doc)
  return '```widget ' + name + '\n' + doc.toString() + '```\n'
}

/** Required keys that are still empty. */
export function missing(
  values: Record<string, unknown>,
  schema: LxSchema,
): string[] {
  return (schema.required ?? []).filter(
    (k) => values[k] === undefined || values[k] === '',
  )
}
