import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ChapterManager } from '@/components/editor/chapter-manager'

const ch = (id: number, slug: string, title: string, position: number) => ({
  id,
  courseId: id < 100 ? 1 : 2,
  slug,
  title,
  summary: `${slug} summary`,
  sourceRef: 'Larson 1.1',
  position,
  lessonCount: 0,
})

const api = vi.hoisted(() => ({
  listChapters: vi.fn(),
  createChapter: vi.fn(async () => ({})),
  deleteChapter: vi.fn(),
  reorderChapters: vi.fn(),
  updateChapter: vi.fn(),
  getTranslation: vi.fn(),
}))
vi.mock('@/lib/api/learning', () => api)

describe('ChapterManager other-language column (A2-04)', () => {
  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockClear())
  })

  it('shows paired chapters and creates the missing ones in the twin course', async () => {
    const twinChapters = [ch(101, 'ch1', 'Systems of equations', 0)]
    api.listChapters.mockImplementation(async (id: number) =>
      id === 1
        ? [
            ch(1, 'ch1', 'دستگاه معادلات', 0),
            ch(2, 'ch2', 'ماتریس‌ها', 1),
            ch(3, 'ch3', 'دترمینان', 2),
          ]
        : twinChapters,
    )
    api.getTranslation.mockResolvedValue({
      id: 1,
      locale: 'fa',
      twin: { id: 2, locale: 'en', slug: 'ela', title: 'LA', status: 'draft' },
      candidates: [],
    })
    render(<ChapterManager courseId={1} />)
    expect(await screen.findByText(/✓ Systems of equations/)).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Create' })).toHaveLength(2)

    fireEvent.click(screen.getAllByRole('button', { name: 'Create' })[0])
    await waitFor(() => expect(api.createChapter).toHaveBeenCalledTimes(1))
    expect(api.createChapter).toHaveBeenCalledWith(2, {
      slug: 'ch2',
      title: 'ماتریس‌ها',
      summary: 'ch2 summary',
      sourceRef: 'Larson 1.1',
      position: 1,
    })

    fireEvent.click(
      screen.getByRole('button', {
        name: /Create the 2 missing English chapters/,
      }),
    )
    await waitFor(() => expect(api.createChapter).toHaveBeenCalledTimes(3))
  })

  it('explains when there is no other-language course, and survives errors', async () => {
    api.listChapters.mockResolvedValue([ch(1, 'ch1', 'یک', 0)])
    api.getTranslation.mockResolvedValue({
      id: 1,
      locale: 'fa',
      twin: null,
      candidates: [],
    })
    const { unmount } = render(<ChapterManager courseId={1} />)
    expect(
      await screen.findByText(/no other-language version yet/),
    ).toBeTruthy()
    unmount()
    api.getTranslation.mockRejectedValue(new Error('offline'))
    render(<ChapterManager courseId={1} />)
    expect(await screen.findByDisplayValue('یک')).toBeTruthy()
    expect(screen.queryByText(/English/)).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
