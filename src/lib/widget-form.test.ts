import { describe, expect, it } from 'vitest'
import type { LxSchema } from '@/lib/lx-site'
import {
  fenceAt,
  fieldKind,
  formFields,
  fromText,
  missing,
  readFence,
  toText,
  writeFence,
} from './widget-form'

const vectors: LxSchema = {
  type: 'object',
  required: ['id'],
  properties: {
    id: { type: 'string' },
    u: { type: 'array', 'x-ui': 'vector' },
    m: { type: 'array', 'x-ui': 'matrix' },
    goal: { enum: ['ref', 'rref'] },
    lattice: { type: 'boolean' },
    box: { type: 'number' },
    fns: { 'x-ui': 'yaml' },
    caption: { type: 'string', 'x-label': { fa: 'زیرنویس', en: 'Caption' } },
  },
}

describe('widget form (P2-04)', () => {
  it('maps schema properties to field kinds', () => {
    expect(formFields(vectors).map((f) => [f.key, f.kind, f.required])).toEqual(
      [
        ['id', 'text', true],
        ['u', 'vector', false],
        ['m', 'matrix', false],
        ['goal', 'enum', false],
        ['lattice', 'boolean', false],
        ['box', 'number', false],
        ['fns', 'yaml', false],
        ['caption', 'text', false],
      ],
    )
    expect(formFields(vectors).at(-1)?.label).toBe('Caption')
    expect(fieldKind({ type: ['number', 'string'] })).toBe('text')
  })

  it('reads matrices and vectors the way people type them', () => {
    expect(fromText('matrix', '1, 2\n3, 1/2\n')).toEqual([
      [1, 2],
      [3, '1/2'],
    ])
    expect(fromText('matrix', '1 2; 3 4')).toEqual([
      [1, 2],
      [3, 4],
    ])
    expect(fromText('vector', '[2, -1.5]')).toEqual([2, -1.5])
    expect(fromText('list', 'a\n\nb')).toEqual(['a', 'b'])
    expect(fromText('text', '  ')).toBeUndefined()
    expect(fromText('boolean', 'true')).toBe(true)
    expect(() => fromText('yaml', 'a: [')).toThrow()
  })

  it('round-trips values through field text', () => {
    const m = [
      [1, 2],
      [3, 4],
    ]
    expect(fromText('matrix', toText('matrix', m))).toEqual(m)
    expect(fromText('vector', toText('vector', [1, 'a']))).toEqual([1, 'a'])
    // An explicit false survives (some widgets default to true).
    expect(fromText('boolean', toText('boolean', false))).toBe(false)
    expect(fromText('boolean', toText('boolean', undefined))).toBeUndefined()
    const fns = [{ f: 'x^2', label: 'square' }]
    expect(fromText('yaml', toText('yaml', fns))).toEqual(fns)
  })

  it('writes fences in schema order with short lists inline', () => {
    const text = writeFence(
      'vectors',
      {
        caption: 'Hi',
        u: [2, 1],
        id: 'v1',
        m: [
          [1, 0],
          [0, 1],
        ],
        box: undefined,
      },
      vectors,
    )
    expect(text).toBe(
      '```widget vectors\nid: v1\nu: [ 2, 1 ]\nm:\n  - [ 1, 0 ]\n  - [ 0, 1 ]\ncaption: Hi\n```\n',
    )
    expect(missing({ u: [1] }, vectors)).toEqual(['id'])
  })

  it('finds the widget fence around the caret', () => {
    const doc =
      'intro\n\n```widget lines\nid: l1\neqs: [[1, 1, 3]]\n```\n\nafter'
    const pos = doc.indexOf('eqs')
    const f = fenceAt(doc, pos)!
    expect(f.name).toBe('lines')
    expect(readFence(f.body)).toEqual({ id: 'l1', eqs: [[1, 1, 3]] })
    expect(doc.slice(f.start, f.end)).toBe(
      '```widget lines\nid: l1\neqs: [[1, 1, 3]]\n```\n',
    )
    expect(fenceAt(doc, 2)).toBeNull()
    expect(fenceAt(doc, doc.length)).toBeNull()
    expect(readFence('- not a map')).toEqual({})
    // Caret right after the closing line (here: end of text) is outside.
    const last = '```widget lines\nid: l1\n```\n'
    expect(fenceAt(last, last.length)).toBeNull()
    expect(fenceAt(last, last.length - 1)?.name).toBe('lines')
  })
})
