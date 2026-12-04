/** "owner/repo:path" → a GitHub link to that folder, or null. */
export function repoLink(
  source: string,
): { label: string; href: string } | null {
  const m = source.match(/^([\w.-]+\/[\w.-]+):(.*)$/)
  if (!m) return null
  const path = m[2].replace(/^\/+/, '')
  return {
    label: path ? `${m[1]}/${path}` : m[1],
    href: `https://github.com/${m[1]}/tree/main/${path}`,
  }
}
