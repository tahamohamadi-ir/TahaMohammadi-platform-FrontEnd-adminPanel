import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { BadgeForm } from '@/pages/LearningGamePage'

describe('BadgeForm', () => {
  it('shows the fields of the chosen rule and sends a typed rule', () => {
    const onSave = vi.fn()
    render(
      <BadgeForm
        value={{
          slug: 'ace',
          title: 'Ace',
          description: '',
          icon: 'trophy',
          rule: { type: 'lessons_done', n: 3 },
          enabled: true,
        }}
        busy={false}
        onSave={onSave}
        onCancel={() => {}}
      />,
    )
    expect(screen.getByLabelText('n')).toHaveValue(3)
    fireEvent.change(screen.getByLabelText('Condition'), {
      target: { value: 'exam_score' },
    })
    expect(screen.queryByLabelText('n')).toBeNull()
    fireEvent.change(screen.getByLabelText('Minimum %'), {
      target: { value: '80' },
    })
    fireEvent.change(screen.getByLabelText('Chapter slug (e.g. ch3)'), {
      target: { value: 'ch3' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save badge' }))
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        slug: 'ace',
        rule: { type: 'exam_score', min: 80, chapter: 'ch3' },
      }),
    )
  })
})
