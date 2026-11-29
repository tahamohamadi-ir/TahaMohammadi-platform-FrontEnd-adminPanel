import { describe, expect, it } from 'vitest'

import type { CompositionListItemOut } from '@/lib/api/composition'
import { groupPages, pageKey, pageSlugFromKey } from '@/lib/composition/pages'

function item(key: string, locale: string, id: number): CompositionListItemOut {
  return {
    id,
    key,
    kind: 'page',
    locale,
    title: key,
    status: 'draft',
    publishedAt: null,
    updatedAt: '2026-11-14T00:00:00Z',
  }
}

describe('page keys', () => {
  it('builds and reads page-<slug>-<locale>', () => {
    expect(pageKey('home', 'fa')).toBe('page-home-fa')
    expect(pageSlugFromKey('page-research-notes-en', 'en')).toBe(
      'research-notes',
    )
  })

  it('leaves a key that does not match its locale untouched', () => {
    expect(pageSlugFromKey('page-home-fa', 'en')).toBe('page-home-fa')
  })
})

describe('groupPages', () => {
  it('puts both languages of a slug on one row, sorted by slug', () => {
    const groups = groupPages([
      item('page-home-fa', 'fa', 1),
      item('page-about-en', 'en', 2),
      item('page-home-en', 'en', 3),
    ])
    expect(groups.map((group) => group.slug)).toEqual(['about', 'home'])
    expect(groups[1].byLocale.fa?.id).toBe(1)
    expect(groups[1].byLocale.en?.id).toBe(3)
    expect(groups[0].byLocale.fa).toBeUndefined()
  })

  it('ignores locales other than fa and en', () => {
    expect(groupPages([item('page-home-de', 'de', 9)])).toEqual([])
  })
})
