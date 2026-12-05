import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { LanguageVersionsPanel } from '@/components/learning/LanguageVersionsPanel'

const api = vi.hoisted(() => ({
  getTranslation: vi.fn(),
  linkTranslation: vi.fn(),
  createSibling: vi.fn(),
  checkParity: vi.fn(),
}))
vi.mock('@/lib/api/learning', () => api)

const stories = vi.hoisted(() => ({
  fetchContentDetail: vi.fn(async (_e: string, id: number) => ({
    fields: { storyId: id * 10 },
  })),
  fetchCompositionDetail: vi.fn(async (id: number) => ({
    sections: [
      {
        blocks: [
          {
            blockType: 'lesson_text',
            settings: { lmd: `text of story ${id}` },
          },
        ],
      },
    ],
  })),
}))
vi.mock('@/lib/api/content', () => ({
  fetchContentDetail: stories.fetchContentDetail,
}))
vi.mock('@/lib/api/composition', () => ({
  fetchCompositionDetail: stories.fetchCompositionDetail,
}))

const v = (id: number, locale: string, title: string) => ({
  id,
  locale,
  slug: `s${id}`,
  title,
  status: 'draft',
})

function setup(kind: 'course' | 'lesson' = 'lesson') {
  render(
    <MemoryRouter initialEntries={['/content/lesson/5']}>
      <Routes>
        <Route
          path="/content/lesson/5"
          element={<LanguageVersionsPanel kind={kind} id={5} />}
        />
        <Route path="/content/:entity/:id" element={<p>edit page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('LanguageVersionsPanel (A2-03)', () => {
  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset())
  })

  it('creates the missing version and opens it', async () => {
    api.getTranslation.mockResolvedValue({
      id: 5,
      locale: 'fa',
      twin: null,
      candidates: [],
    })
    api.createSibling.mockResolvedValue(v(9, 'en', 'One'))
    setup()
    fireEvent.click(
      await screen.findByRole('button', { name: /English version/ }),
    )
    expect(await screen.findByText('edit page')).toBeTruthy()
    expect(api.createSibling).toHaveBeenCalledWith('lesson', 5)
  })

  it('links an existing version', async () => {
    api.getTranslation.mockResolvedValue({
      id: 5,
      locale: 'fa',
      twin: null,
      candidates: [v(7, 'en', 'First')],
    })
    api.linkTranslation.mockResolvedValue({
      id: 5,
      locale: 'fa',
      twin: v(7, 'en', 'First'),
      candidates: [],
    })
    setup('course')
    fireEvent.change(await screen.findByRole('combobox'), {
      target: { value: '7' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Link' }))
    expect(await screen.findByText('First')).toBeTruthy()
    expect(api.linkTranslation).toHaveBeenCalledWith('course', 5, 7)
  })

  it('checks parity with Persian first, whichever side is open', async () => {
    api.getTranslation.mockResolvedValue({
      id: 5,
      locale: 'en',
      twin: v(6, 'fa', 'یک'),
      candidates: [],
    })
    api.checkParity.mockResolvedValue({
      ok: false,
      issues: [
        {
          code: 'STEP_COUNT',
          message: 'fa has 3 steps, en has 2',
          locale: 'en',
          line: null,
        },
      ],
    })
    setup()
    fireEvent.click(
      await screen.findByRole('button', { name: /fa and en match/ }),
    )
    expect(await screen.findByText(/fa has 3 steps/)).toBeTruthy()
    expect(api.checkParity).toHaveBeenCalledWith(
      'text of story 60',
      'text of story 50',
    )
  })
})
