import { useEffect, useState } from 'react'
import { loadLxSite, type LxSite } from '@/lib/lx-site'

/** The site's renderer: undefined while loading, null when unavailable. */
export function useLxSite(): LxSite | null | undefined {
  const [site, setSite] = useState<LxSite | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    loadLxSite().then(
      (s) => live && setSite(s),
      () => live && setSite(null),
    )
    return () => {
      live = false
    }
  }, [])
  return site
}
