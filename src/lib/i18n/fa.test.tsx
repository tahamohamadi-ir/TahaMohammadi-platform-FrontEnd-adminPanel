import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { useTr } from '@/lib/i18n/copy'
import { PreferencesProvider } from '@/lib/preferences/PreferencesProvider'

function Sample() {
  const tr = useTr()
  return (
    <>
      <p>{tr('Owner approval queue')}</p>
      <p>{tr('Nudge {id} left', { id: 'impact' })}</p>
      <p>{tr('Not in the dictionary')}</p>
    </>
  )
}

describe('sentence translation', () => {
  beforeEach(() => localStorage.clear())

  it('translates approved sentences, fills values and keeps the rest', () => {
    localStorage.setItem('admin-locale', 'fa')
    render(
      <PreferencesProvider>
        <Sample />
      </PreferencesProvider>,
    )
    expect(screen.getByText('صف تأیید مالک')).toBeInTheDocument()
    expect(screen.getByText('جابه‌جایی impact به چپ')).toBeInTheDocument()
    expect(screen.getByText('Not in the dictionary')).toBeInTheDocument()
  })
})
