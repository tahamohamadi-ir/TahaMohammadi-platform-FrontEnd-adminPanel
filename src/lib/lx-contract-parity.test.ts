import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { LxContract } from '@/lib/lx-site'
import { snippetGroups } from '@/lib/lmd-snippets'
import {
  formFields,
  fromText,
  missing,
  readFence,
  toText,
  writeFence,
} from '@/lib/widget-form'

/**
 * Q2-01 (admin side): the insert menus and the widget builder cover the
 * site's real registry. The contract lives in the public-site checkout next
 * to this one (or LX_CONTRACT); when neither is there (this repo's own CI)
 * the suite is skipped, since the admin loads the contract at run time.
 */
const path =
  process.env.LX_CONTRACT ??
  resolve(__dirname, '../../../public-site/contracts/lx-widgets.schema.json')
const contract: LxContract | null = existsSync(path)
  ? (JSON.parse(readFileSync(path, 'utf8')) as LxContract)
  : null

const body = (snippet: string) =>
  snippet.match(/```widget [\w-]+\n([\s\S]*?)```/)?.[1] ?? ''

describe.skipIf(!contract)('admin covers the site registry (Q2-01)', () => {
  // The body still runs (to collect tests) when skipped, so no `!` here.
  const c: LxContract = contract ?? {
    version: 0,
    widgets: [],
    fences: [],
    quizTypes: [],
    directives: [],
  }
  const ready = c.widgets.filter((w) => w.status === 'ready')

  it('every ready widget, quiz type, fence and box has a menu entry', () => {
    const labels = snippetGroups(c).flatMap((g) => g.items.map((i) => i.label))
    const expected = [
      ...ready.map((w) => w.label.en),
      ...c.quizTypes.filter((q) => q.snippet).map((q) => q.label.en),
      ...c.directives.filter((d) => d.snippet).map((d) => d.label.en),
      ...c.fences
        .filter((f) => f.snippet && f.name !== 'widget' && f.name !== 'quiz')
        .map((f) => f.label.en),
    ]
    for (const l of expected) expect(labels).toContain(l)
    for (const q of c.quizTypes) expect(q.snippet, q.name).toBeTruthy()
    for (const d of c.directives) expect(d.snippet, d.name).toBeTruthy()
  })

  for (const w of ready)
    it(`widget ${w.name}: the builder form reads and rewrites its snippet`, () => {
      const fields = formFields(w.schema)
      expect(fields.length).toBeGreaterThan(0)
      const value = readFence(body(w.snippet))
      expect(missing(value, w.schema)).toEqual([])
      // Every value goes through its form field and comes back the same.
      const back: Record<string, unknown> = {}
      for (const f of fields) {
        if (value[f.key] === undefined) continue
        back[f.key] = fromText(f.kind, toText(f.kind, value[f.key]))
        expect(back[f.key], `${w.name}.${f.key}`).toEqual(value[f.key])
      }
      // Keys the schema does not list would be lost by the form.
      expect(Object.keys(value).filter((k) => !(k in back))).toEqual([])
      expect(readFence(body(writeFence(w.name, back, w.schema)))).toEqual(value)
    })
})
