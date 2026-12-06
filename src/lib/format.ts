import type { AdminLocale } from '@/lib/preferences/PreferencesProvider'

/** Gregorian calendar in both locales (the backend and the public site speak
 * Gregorian); Persian only changes digits and wording. */
const TAGS: Record<AdminLocale, string> = {
  en: 'en-GB',
  fa: 'fa-IR-u-ca-gregory',
}

function parse(value: string | null | undefined): Date | null {
  if (!value) return null
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export function formatDate(
  value: string | null | undefined,
  locale: AdminLocale,
): string {
  const date = parse(value)
  if (!date) return '—'
  return new Intl.DateTimeFormat(TAGS[locale], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date)
}

export function formatDateTime(
  value: string | null | undefined,
  locale: AdminLocale,
): string {
  const date = parse(value)
  if (!date) return '—'
  return new Intl.DateTimeFormat(TAGS[locale], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

/** The exact instant, for a tooltip or a `<time dateTime>` attribute. */
export function isoOf(value: string | null | undefined): string | undefined {
  return parse(value)?.toISOString()
}
