import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { getBuildStatus } from '@/lib/api/learning'
import { usePreferences } from '@/lib/preferences/PreferencesProvider'

const COPY = {
  en: {
    text: 'Publishing does not update the public site yet: the automatic site build is not set up, so published courses and lessons stay hidden until a build runs.',
    link: 'Publication jobs',
  },
  fa: {
    text: 'انتشار هنوز سایت عمومی را به‌روز نمی‌کند: ساخت خودکار سایت راه‌اندازی نشده است، پس دوره‌ها و درس‌های منتشرشده تا اجرای یک build دیده نمی‌شوند.',
    link: 'کارهای انتشار',
  },
} as const

/** Global notice shown only when the backend reports that automatic site
 * builds are not configured. Silent on errors so it never blocks the shell. */
export function SiteBuildBanner() {
  const { locale } = usePreferences()
  const [off, setOff] = useState(false)

  useEffect(() => {
    let active = true
    getBuildStatus()
      .then((status) => {
        if (active) setOff(status.configured === false)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  if (!off) return null
  const t = COPY[locale]
  return (
    <div
      role="status"
      className="border-b border-amber-500/40 bg-amber-500/10 px-4 py-2 text-sm sm:px-6"
    >
      {t.text}{' '}
      <Link to="/publication-jobs" className="font-semibold">
        {t.link}
      </Link>
    </div>
  )
}
