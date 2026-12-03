/**
 * Logic for the side-by-side fa | en lesson editor (Learning v2 A2-02):
 * where each step heading starts, how a scroll position in one language maps
 * to the other, and how an edited text goes back into its story page.
 */
import type {
  CompositionDetailOut,
  CompositionUpdateIn,
} from '@/lib/api/composition'

/** Character offsets of the `## ` step headings, skipping fenced code. */
export function headingStarts(text: string): number[] {
  const out: number[] = []
  let fence: string | null = null
  let pos = 0
  for (const line of text.split('\n')) {
    const m = line.match(/^\s{0,3}(`{3,}|~{3,})/)
    if (m) {
      if (!fence) fence = m[1]
      else if (m[1][0] === fence[0] && m[1].length >= fence.length) fence = null
    } else if (!fence && /^##\s/.test(line)) out.push(pos)
    pos += line.length + 1
  }
  return out
}

/**
 * Map a scroll position between two documents that have matching steps.
 * `from` and `to` are the pixel tops of each step in each textarea, with
 * the scroll height appended; positions inside step i keep their fraction.
 * Extra steps on one side (a parity problem) map to the last shared step.
 */
export function mapScroll(from: number[], to: number[], top: number): number {
  if (from.length < 2 || to.length < 2) return top
  const a = [0, ...from]
  const b = [0, ...to]
  const n = Math.min(a.length, b.length) - 1
  let i = 0
  while (i < n - 1 && top >= a[i + 1]) i++
  const span = a[i + 1] - a[i]
  const f = span > 0 ? Math.min(1, Math.max(0, (top - a[i]) / span)) : 0
  return b[i] + f * (b[i + 1] - b[i])
}

type Section = NonNullable<CompositionDetailOut['sections']>[number]
type Block = NonNullable<Section['blocks']>[number]

/** The lesson text (LMD) stored in a story page, or null if it has none. */
export function storyText(page: CompositionDetailOut): string | null {
  for (const s of page.sections ?? [])
    for (const b of s.blocks ?? [])
      if (b.blockType === 'lesson_text') {
        const lmd = (b.settings as Record<string, unknown> | undefined)?.lmd
        return typeof lmd === 'string' ? lmd : ''
      }
  return null
}

/** The full update for a story page with its lesson text replaced. */
export function withStoryText(
  page: CompositionDetailOut,
  lmd: string,
): CompositionUpdateIn {
  let done = false
  const block = (b: Block) => {
    const settings = { ...((b.settings as Record<string, unknown>) ?? {}) }
    if (b.blockType === 'lesson_text' && !done) {
      settings.lmd = lmd
      done = true
    }
    return { blockType: b.blockType, enabled: b.enabled, settings }
  }
  const sections = (page.sections ?? []).map((s: Section) => ({
    enabled: s.enabled,
    layout: s.layout,
    ratio: s.ratio,
    blocks: (s.blocks ?? []).map(block),
  }))
  if (!done)
    sections.push({
      enabled: true,
      layout: '1col',
      ratio: '',
      blocks: [{ blockType: 'lesson_text', enabled: true, settings: { lmd } }],
    })
  return { sections }
}
