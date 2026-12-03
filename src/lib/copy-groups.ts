/** Managed-copy keys grouped by prefix (settings table filter). */

export interface CopyEntry {
  key: string
  value: string
}

/** The group of a copy key: the part before the first dot. */
export const copyGroup = (key: string): string => key.split('.')[0] ?? ''

/** Groups with their key counts, largest first. */
export function copyGroups(entries: CopyEntry[]): [string, number][] {
  const counts = new Map<string, number>()
  for (const e of entries)
    if (e.key)
      counts.set(copyGroup(e.key), (counts.get(copyGroup(e.key)) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}
