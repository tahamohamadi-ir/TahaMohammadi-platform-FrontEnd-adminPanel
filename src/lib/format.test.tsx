import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { DateText } from '@/components/ui/DateText'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDate, formatDateTime, isoOf } from '@/lib/format'
import { PreferencesProvider } from '@/lib/preferences/PreferencesProvider'

describe('formatters', () => {
  it('formats in the interface language and never shows raw ISO', () => {
    const iso = '2026-12-06T16:11:24.409Z'
    expect(formatDate(iso, 'en')).toBe('6 Dec 2026')
    expect(formatDate(iso, 'en')).not.toContain('T16')
    expect(formatDateTime(iso, 'en')).toContain('2026')
    // Persian digits, Gregorian year
    expect(formatDate(iso, 'fa')).toMatch(/[۰-۹]/)
    expect(formatDate(iso, 'fa')).toContain('۲۰۲۶')
  })

  it('shows a dash for missing or invalid values', () => {
    expect(formatDate(null, 'en')).toBe('—')
    expect(formatDate('not a date', 'fa')).toBe('—')
    expect(isoOf(undefined)).toBeUndefined()
  })
})

describe('DateText and StatusBadge', () => {
  it('keeps the exact instant in the tooltip and dateTime', () => {
    render(
      <PreferencesProvider>
        <DateText value="2026-12-06T16:11:24.409Z" withTime />
      </PreferencesProvider>,
    )
    const el = document.querySelector('time')!
    expect(el).toHaveAttribute('dateTime', '2026-12-06T16:11:24.409Z')
    expect(el).toHaveAttribute('title', '2026-12-06T16:11:24.409Z')
  })

  it('writes the status word, with the raw value as the tooltip', () => {
    render(
      <PreferencesProvider>
        <StatusBadge status="not_requested" />
      </PreferencesProvider>,
    )
    const badge = screen.getByText('not requested')
    expect(badge).toHaveClass('badge--not_requested')
    expect(badge).toHaveAttribute('title', 'not_requested')
  })
})
