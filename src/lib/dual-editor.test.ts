import { describe, expect, it } from 'vitest'
import type { CompositionDetailOut } from '@/lib/api/composition'
import {
  headingStarts,
  mapScroll,
  storyText,
  withStoryText,
} from './dual-editor'

describe('dual editor logic (A2-02)', () => {
  it('finds step headings outside code fences', () => {
    const t = '## One\ntext\n```yaml\n## not a step\n```\n## Two\n### sub\n'
    expect(headingStarts(t).map((i) => t.slice(i, i + 6))).toEqual([
      '## One',
      '## Two',
    ])
  })

  it('keeps the same step and fraction in view', () => {
    // fa steps at 0, 100, 300 (end 500); en at 0, 50, 350 (end 400)
    const fa = [0, 100, 300, 500]
    const en = [0, 50, 350, 400]
    expect(mapScroll(fa, en, 0)).toBe(0)
    expect(mapScroll(fa, en, 200)).toBe(200) // halfway through step 2
    expect(mapScroll(fa, en, 300)).toBe(350)
    expect(mapScroll(fa, en, 400)).toBe(375)
    // an extra step on one side clamps to the shared ones
    expect(mapScroll([0, 100, 200, 300], [0, 100, 200], 250)).toBe(200)
  })

  it('replaces only the lesson text of a story page', () => {
    const page = {
      id: 7,
      updatedAt: 't1',
      sections: [
        {
          id: 1,
          position: 0,
          enabled: true,
          layout: '1col',
          ratio: '',
          blocks: [
            {
              id: 2,
              position: 0,
              blockType: 'lesson_text',
              enabled: true,
              settings: { lmd: 'old', x: 1 },
            },
          ],
        },
      ],
    } as unknown as CompositionDetailOut
    expect(storyText(page)).toBe('old')
    expect(withStoryText(page, 'new')).toEqual({
      sections: [
        {
          enabled: true,
          layout: '1col',
          ratio: '',
          blocks: [
            {
              blockType: 'lesson_text',
              enabled: true,
              settings: { lmd: 'new', x: 1 },
            },
          ],
        },
      ],
    })
    const empty = { ...page, sections: [] } as unknown as CompositionDetailOut
    expect(storyText(empty)).toBeNull()
    expect(withStoryText(empty, 'x').sections[0].blocks?.[0].settings).toEqual({
      lmd: 'x',
    })
  })
})
