import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AdminApiError } from '@/lib/api/auth'
import { LessonLearningPanel } from '@/components/learning/LessonLearningPanel'
import { runLabel } from '@/components/learning/build-label'

const api = vi.hoisted(() => ({
  getLessonLearning: vi.fn(),
  putLessonLearning: vi.fn(),
  patchReviewChecks: vi.fn(),
  publishPair: vi.fn(),
  getBuildStatus: vi.fn(async () => ({ configured: false, runs: [] })),
}))
vi.mock('@/lib/api/learning', () => api)

const state = (checked: boolean, twin = true) => ({
  id: 5,
  locale: 'fa',
  status: 'draft',
  reviewChecks: { solutions: checked, answers: checked, translation: checked },
  concepts: ['minor'],
  requires: [],
  twin: twin ? { id: 6, locale: 'en', status: 'draft' } : null,
  courseLessons: [{ slug: 'det-2x2', title: 'Two by two' }],
})

function setup() {
  render(
    <MemoryRouter>
      <LessonLearningPanel lessonId={5} />
    </MemoryRouter>,
  )
}

describe('LessonLearningPanel', () => {
  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockClear())
  })

  it('publishes both languages when every box is ticked', async () => {
    api.getLessonLearning.mockResolvedValue(state(true))
    api.publishPair.mockResolvedValue({
      lessons: [
        {
          id: 5,
          locale: 'fa',
          status: 'published',
          publishedAt: null,
          reviewChecks: {},
        },
        {
          id: 6,
          locale: 'en',
          status: 'published',
          publishedAt: null,
          reviewChecks: {},
        },
      ],
    })
    setup()
    expect(
      await screen.findByText(/English version: draft/),
    ).toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('button', { name: 'Publish both languages' }),
    )
    expect(
      await screen.findByText('Published: Persian and English.'),
    ).toBeInTheDocument()
    expect(api.publishPair).toHaveBeenCalledWith(5, false)
  })

  it('warns when review is not finished', async () => {
    api.getLessonLearning.mockResolvedValue(state(false))
    setup()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Publish both languages' }),
    )
    expect(
      screen.getByRole('alertdialog', { name: 'Review not finished' }),
    ).toBeInTheDocument()
    expect(api.publishPair).not.toHaveBeenCalled()
  })

  it('offers single-language publish on PAIR_INCOMPLETE', async () => {
    api.getLessonLearning.mockResolvedValue(state(true, false))
    api.publishPair
      .mockRejectedValueOnce(
        new AdminApiError('No twin', 'conflict', 'PAIR_INCOMPLETE', 409),
      )
      .mockResolvedValueOnce({
        lessons: [
          {
            id: 5,
            locale: 'fa',
            status: 'published',
            publishedAt: null,
            reviewChecks: {},
          },
        ],
      })
    setup()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Publish this lesson' }),
    )
    fireEvent.click(
      await screen.findByRole('button', { name: 'Publish only this language' }),
    )
    expect(await screen.findByText('Published: Persian.')).toBeInTheDocument()
    expect(api.publishPair).toHaveBeenLastCalledWith(5, true)
  })

  it('saves a review tick', async () => {
    api.getLessonLearning.mockResolvedValue(state(false))
    api.patchReviewChecks.mockResolvedValue({
      reviewChecks: { solutions: true, answers: false, translation: false },
    })
    setup()
    fireEvent.click(await screen.findByLabelText('Solutions checked'))
    expect(api.patchReviewChecks).toHaveBeenCalledWith(5, { solutions: true })
  })
})

describe('runLabel', () => {
  it('names each build state', () => {
    expect(runLabel(undefined)).toBe('No builds yet')
    const run = {
      conclusion: null,
      createdAt: null,
      htmlUrl: null,
      event: null,
    }
    expect(runLabel({ ...run, status: 'queued' })).toBe('Queued')
    expect(runLabel({ ...run, status: 'in_progress' })).toBe('Building')
    expect(
      runLabel({ ...run, status: 'completed', conclusion: 'success' }),
    ).toBe('On the site')
    expect(
      runLabel({ ...run, status: 'completed', conclusion: 'failure' }),
    ).toBe('Failed')
  })
})
