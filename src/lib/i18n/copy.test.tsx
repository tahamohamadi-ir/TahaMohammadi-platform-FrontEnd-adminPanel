import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PreferencesProvider } from '@/lib/preferences/PreferencesProvider'
import { LifecycleSection } from '@/pages/content-edit/LifecycleSection'

function renderLifecycle() {
  return render(
    <PreferencesProvider>
      <LifecycleSection
        currentStatus="draft"
        busy={false}
        approvalBlocked={false}
        onTransition={vi.fn()}
      />
    </PreferencesProvider>,
  )
}

describe('interface copy', () => {
  beforeEach(() => localStorage.clear())

  it('shows the approved Persian wording when the interface is Persian', () => {
    localStorage.setItem('admin-locale', 'fa')
    renderLifecycle()
    expect(screen.getByRole('button', { name: 'انتشار' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'ارسال برای بازبینی' }),
    ).toBeInTheDocument()
  })

  it('stays English by default', () => {
    renderLifecycle()
    expect(screen.getByRole('button', { name: 'Publish' })).toBeInTheDocument()
  })
})
