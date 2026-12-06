/** Mirror of `ALLOWED_TRANSITIONS` in
 * Back-End/apps/content/services/lifecycle.py. The server stays the only
 * authority; this table only hides actions it would reject. */
export const ALLOWED_TRANSITIONS: Record<string, readonly string[]> = {
  draft: ['review', 'scheduled', 'published', 'archived'],
  review: ['draft', 'scheduled', 'published', 'archived'],
  scheduled: ['draft', 'published', 'archived'],
  published: ['archived'],
  archived: ['draft'],
}

export function canTransition(from: string, to: string): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false
}
