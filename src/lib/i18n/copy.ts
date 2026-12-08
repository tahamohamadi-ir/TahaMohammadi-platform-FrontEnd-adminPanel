import { FA } from '@/lib/i18n/fa'
import { usePreferences } from '@/lib/preferences/PreferencesProvider'

/* Interface copy (ADMIN-UIR-05b). The Persian wording was approved by the
 * owner (ADMIN-UI-COPY-FA-DRAFT-2026-12-07). Add a string here only with an
 * approved translation; unlisted text stays English. */
export const COPY = {
  save: { en: 'Save', fa: 'ذخیره' },
  saving: { en: 'Saving…', fa: 'در حال ذخیره…' },
  saved: { en: 'Saved', fa: 'ذخیره شد' },
  retry: { en: 'Retry', fa: 'تلاش دوباره' },
  loading: { en: 'Loading…', fa: 'در حال بارگذاری…' },
  search: { en: 'Search', fa: 'جست‌وجو' },
  locale: { en: 'Locale', fa: 'زبان محتوا' },
  allLocales: { en: 'All locales', fa: 'همهٔ زبان‌ها' },
  status: { en: 'Status', fa: 'وضعیت' },
  allStatuses: { en: 'All statuses', fa: 'همهٔ وضعیت‌ها' },
  course: { en: 'Course', fa: 'دوره' },
  allCourses: { en: 'All courses', fa: 'همهٔ دوره‌ها' },
  title: { en: 'Title', fa: 'عنوان' },
  slug: { en: 'Slug', fa: 'نامک' },
  updated: { en: 'Updated', fa: 'آخرین تغییر' },
  selectPage: { en: 'Select page', fa: 'انتخاب همین صفحه' },
  publishSelected: { en: 'Publish selected', fa: 'انتشار انتخاب‌شده‌ها' },
  publishAllDrafts: {
    en: 'Publish all drafts',
    fa: 'انتشار همهٔ پیش‌نویس‌ها',
  },
  archiveSelected: { en: 'Archive selected', fa: 'بایگانی انتخاب‌شده‌ها' },
  previousPage: { en: 'Previous page', fa: 'صفحهٔ قبل' },
  nextPage: { en: 'Next page', fa: 'صفحهٔ بعد' },
  submitForReview: { en: 'Submit for review', fa: 'ارسال برای بازبینی' },
  publish: { en: 'Publish', fa: 'انتشار' },
  schedule: { en: 'Schedule', fa: 'زمان‌بندی' },
  archive: { en: 'Archive', fa: 'بایگانی' },
  backToDraft: { en: 'Back to draft', fa: 'برگشت به پیش‌نویس' },
  changedElsewhere: {
    en: 'Changed elsewhere',
    fa: 'در جای دیگری تغییر کرده است',
  },
  reloadLatest: { en: 'Reload latest', fa: 'بارگذاری آخرین نسخه' },
  listUnavailable: { en: 'List unavailable', fa: 'فهرست در دسترس نیست' },
  backendSilent: {
    en: 'The backend did not answer.',
    fa: 'سرور پاسخی نداد.',
  },
} as const

export type CopyKey = keyof typeof COPY

export function useCopy() {
  const { locale } = usePreferences()
  return (key: CopyKey): string => COPY[key][locale]
}

export type Translate = (
  source: string,
  values?: Record<string, string | number>,
) => string

/** Translate a whole interface sentence; `{name}` marks a value. */
export function useTr(): Translate {
  const { locale } = usePreferences()
  return (source, values) => {
    const text = locale === 'fa' ? (FA[source] ?? source) : source
    if (!values) return text
    return text.replace(/\{(\w+)\}/g, (match, key: string) =>
      key in values ? String(values[key]) : match,
    )
  }
}
