import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DualLessonEditor } from '@/components/learning/DualLessonEditor'
import { AdminApiError } from '@/lib/api/auth'

const api = vi.hoisted(() => ({
  checkParity: vi.fn(),
  fetchContentDetail: vi.fn(async (_e: string, id: number) => ({
    fields: { storyId: id * 10 },
  })),
  fetchCompositionDetail: vi.fn(async (id: number) => ({
    id,
    updatedAt: `rev-${id}`,
    sections: [
      {
        enabled: true,
        layout: '1col',
        ratio: '',
        blocks: [
          {
            blockType: 'lesson_text',
            enabled: true,
            settings: {
              lmd: id === 50 ? '## یک\n\nمتن\n' : '## One\n\ntext\n',
            },
          },
        ],
      },
    ],
  })),
  updateComposition: vi.fn(),
}))
vi.mock('@/lib/api/learning', () => ({
  checkParity: api.checkParity,
  getLessonLearning: vi.fn(async () => ({ contentRepo: '' })),
}))
vi.mock('@/lib/api/content', () => ({
  fetchContentDetail: api.fetchContentDetail,
}))
vi.mock('@/lib/api/composition', () => ({
  fetchCompositionDetail: api.fetchCompositionDetail,
  updateComposition: api.updateComposition,
}))
vi.mock('@/components/editor/use-lx-site', () => ({ useLxSite: () => null }))

describe('DualLessonEditor (A2-02)', () => {
  beforeEach(() => {
    api.checkParity.mockReset().mockResolvedValue({ ok: true, issues: [] })
    api.updateComposition.mockReset()
  })

  it('loads both texts, shows parity and saves one language', async () => {
    render(<DualLessonEditor ids={{ fa: 5, en: 6 }} onClose={() => {}} />)
    const fa = (await screen.findByLabelText(
      'Persian lesson text',
    )) as HTMLTextAreaElement
    expect(fa.value).toContain('## یک')
    expect(fa.dir).toBe('rtl')
    expect(
      await screen.findByText(/Both languages match: 1 steps/),
    ).toBeTruthy()
    expect(api.checkParity).toHaveBeenCalledWith(
      '## یک\n\nمتن\n',
      '## One\n\ntext\n',
    )

    const en = screen.getByLabelText('English lesson text')
    fireEvent.change(en, { target: { value: '## One\n\nbetter text\n' } })
    expect(screen.getByText(/unsaved/)).toBeTruthy()
    api.updateComposition.mockImplementation(async (id: number) => ({
      id,
      updatedAt: 'rev-new',
      sections: [],
    }))
    fireEvent.click(screen.getByRole('button', { name: 'Save English' }))
    await screen.findByText('Saved.')
    expect(api.updateComposition).toHaveBeenCalledTimes(1)
    const [pageId, payload, ifMatch] = api.updateComposition.mock.calls[0]
    expect([pageId, ifMatch]).toEqual([60, 'rev-60'])
    expect(payload.sections[0].blocks[0].settings.lmd).toBe(
      '## One\n\nbetter text\n',
    )
    expect(screen.queryByText(/unsaved/)).toBeNull()
  })

  it('explains a conflict instead of overwriting', async () => {
    api.updateComposition.mockRejectedValue(
      new AdminApiError('stale', 'conflict', 'STALE_REVISION', 409),
    )
    render(<DualLessonEditor ids={{ fa: 5, en: 6 }} onClose={() => {}} />)
    const fa = await screen.findByLabelText('Persian lesson text')
    fireEvent.change(fa, { target: { value: '## یک\n\nتازه\n' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save both' }))
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toMatch(
        /changed elsewhere/,
      ),
    )
  })
})
