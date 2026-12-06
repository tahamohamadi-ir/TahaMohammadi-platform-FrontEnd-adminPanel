import { describe, expect, it } from 'vitest'

import { familyEditorKeys } from '@/components/editor/family-keys'

const sources = import.meta.glob('./*-fields.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const FILE_FOR: Record<string, string> = {
  article: 'article',
  book: 'book',
  collection: 'collection',
  course: 'course',
  'creative-work': 'creative',
  download: 'resource',
  lesson: 'lesson',
  profile: 'profile',
  project: 'project',
  publication: 'publication',
  series: 'series',
  talk: 'talk',
}

function keysIn(source: string): Set<string> {
  const keys = new Set<string>()
  for (const m of source.matchAll(/fieldKey="(\w+)"/g)) keys.add(m[1]!)
  for (const m of source.matchAll(/\$\{prefix\}-(\w+)`/g)) keys.add(m[1]!)
  return keys
}

describe('family editor key table', () => {
  const shared = [
    'seoTitle',
    'seoDescription',
    'socialImageId',
    'translationKey',
    'relatedRecords',
  ]

  for (const [entity, file] of Object.entries(FILE_FOR)) {
    it(`${entity}: table matches what ${file}-fields renders`, () => {
      const source = sources[`./${file}-fields.tsx`]
      expect(source, `missing ${file}-fields.tsx`).toBeTruthy()
      const rendered = keysIn(source!)
      for (const key of shared) rendered.add(key)
      // Identifiers rendered by helpers without a literal key are listed here.
      const expected = familyEditorKeys(entity)
      const missingFromTable = [...rendered].filter(
        (k) => !expected.has(k) && !['storyId'].includes(k),
      )
      expect(missingFromTable).toEqual([])
      const notRendered = [...expected].filter((k) => !rendered.has(k))
      expect(notRendered).toEqual([])
    })
  }

  it('has no editor keys for families without one', () => {
    expect(familyEditorKeys('landing').size).toBe(0)
  })
})
