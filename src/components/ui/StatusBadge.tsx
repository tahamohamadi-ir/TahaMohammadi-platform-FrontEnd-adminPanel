import { usePreferences } from '@/lib/preferences/PreferencesProvider'

const FA: Record<string, string> = {
  draft: 'پیش‌نویس',
  review: 'در بازبینی',
  scheduled: 'زمان‌بندی‌شده',
  published: 'منتشرشده',
  archived: 'بایگانی‌شده',
  active: 'فعال',
  queued: 'در صف',
  running: 'در حال اجرا',
  completed: 'کامل‌شده',
  succeeded: 'موفق',
  cancelled: 'لغوشده',
  failed: 'ناموفق',
  not_requested: 'درخواست نشده',
  blocked: 'مسدود',
}

/** A status as a coloured pill. The word is always shown, so colour is never
 * the only signal. The raw status stays in the tooltip. */
export function StatusBadge({ status }: { status: string }) {
  const { locale } = usePreferences()
  const text =
    locale === 'fa' ? (FA[status] ?? status) : status.replace(/_/g, ' ')
  return (
    <span className={`badge badge--${status}`} title={status}>
      {text}
    </span>
  )
}
