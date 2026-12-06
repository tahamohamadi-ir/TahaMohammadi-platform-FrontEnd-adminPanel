import { formatDate, formatDateTime, isoOf } from '@/lib/format'
import { usePreferences } from '@/lib/preferences/PreferencesProvider'

/** A date in the interface language, with the exact instant on hover and in
 * the `dateTime` attribute. Renders an em dash when there is no value. */
export function DateText({
  value,
  withTime = false,
}: {
  value: string | null | undefined
  withTime?: boolean
}) {
  const { locale } = usePreferences()
  const iso = isoOf(value)
  if (!iso) return <span>—</span>
  return (
    <time dateTime={iso} title={iso} dir="ltr">
      {withTime ? formatDateTime(value, locale) : formatDate(value, locale)}
    </time>
  )
}
