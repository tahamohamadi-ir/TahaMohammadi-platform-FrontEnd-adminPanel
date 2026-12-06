import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { LifecycleSection } from '@/pages/content-edit/LifecycleSection'
import { ALLOWED_TRANSITIONS } from '@/pages/content-edit/lifecycle-transitions'

const ACTIONS: Record<string, string> = {
  draft: 'Back to draft',
  review: 'Submit for review',
  scheduled: 'Schedule',
  published: 'Publish',
  archived: 'Archive',
}

describe('LifecycleSection', () => {
  for (const [from, allowed] of Object.entries(ALLOWED_TRANSITIONS)) {
    it(`from ${from} shows exactly the allowed actions`, () => {
      render(
        <LifecycleSection
          currentStatus={from}
          busy={false}
          approvalBlocked={false}
          onTransition={async () => {}}
        />,
      )
      for (const [to, label] of Object.entries(ACTIONS)) {
        const present = screen.queryByRole('button', { name: label })
        if (allowed.includes(to)) expect(present).not.toBeNull()
        else expect(present).toBeNull()
      }
    })
  }

  it('offers no Publish on an already published record', () => {
    render(
      <LifecycleSection
        currentStatus="published"
        busy={false}
        approvalBlocked={false}
        onTransition={async () => {}}
      />,
    )
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull()
  })
})
