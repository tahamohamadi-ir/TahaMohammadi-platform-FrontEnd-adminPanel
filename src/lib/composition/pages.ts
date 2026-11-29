import type { CompositionListItemOut } from '@/lib/api/composition'

export type PageLocale = 'fa' | 'en'

/** `page-<slug>-<locale>` → `<slug>`; the backend enforces the same shape. */
export function pageSlugFromKey(key: string, locale: string): string {
  const suffix = `-${locale}`
  return key.startsWith('page-') && key.endsWith(suffix)
    ? key.slice('page-'.length, key.length - suffix.length)
    : key
}

export function pageKey(slug: string, locale: PageLocale): string {
  return `page-${slug}-${locale}`
}

export interface PageGroup {
  slug: string
  byLocale: Partial<Record<PageLocale, CompositionListItemOut>>
}

export function groupPages(items: CompositionListItemOut[]): PageGroup[] {
  const groups = new Map<string, PageGroup>()
  for (const item of items) {
    if (item.locale !== 'fa' && item.locale !== 'en') continue
    const slug = pageSlugFromKey(item.key, item.locale)
    const group = groups.get(slug) ?? { slug, byLocale: {} }
    group.byLocale[item.locale] = item
    groups.set(slug, group)
  }
  return [...groups.values()].sort((a, b) => a.slug.localeCompare(b.slug))
}
