import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ImportReport } from '@/lib/api/learning'
import { LearningImportPanel } from '@/pages/content-edit/LearningImportPanel'

const api = vi.hoisted(() => ({
  previewImport: vi.fn(),
  commitImport: vi.fn(),
}))
vi.mock('@/lib/api/learning', () => api)

function report(extra: Partial<ImportReport> = {}): ImportReport {
  return {
    ok: true,
    chapters: [{ slug: 'ch9', action: 'create', locales: ['fa', 'en'] }],
    lessons: [
      {
        slug: 'test-lesson',
        chapter: 'ch9',
        action: 'create',
        locales: {
          fa: { id: null, status: null },
          en: { id: null, status: null },
        },
        errors: [],
        warnings: [],
      },
    ],
    errors: [],
    ...extra,
  }
}

function setup() {
  render(
    <MemoryRouter>
      <LearningImportPanel courseId={3} />
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByLabelText('Bundle text'), {
    target: { value: '@@@ bundle\nversion: 2\n@@@\n' },
  })
}

describe('LearningImportPanel', () => {
  beforeEach(() => {
    api.previewImport.mockReset()
    api.commitImport.mockReset()
  })

  it('keeps save disabled until a clean check', async () => {
    setup()
    const save = screen.getByRole('button', { name: 'Save as drafts' })
    expect(save).toBeDisabled()
    api.previewImport.mockResolvedValue({ status: 200, report: report() })
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    await screen.findByText('No errors.')
    expect(save).toBeEnabled()
  })

  it('shows errors with a jump-to-line button and blocks saving', async () => {
    setup()
    const lesson = {
      ...report().lessons[0],
      errors: [{ code: 'FENCE_SEQ', locale: 'en', line: 2, message: 'differ' }],
    }
    api.previewImport.mockResolvedValue({
      status: 200,
      report: report({ ok: false, lessons: [lesson] }),
    })
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    await screen.findByText('The bundle has errors.')
    fireEvent.click(screen.getByRole('button', { name: 'test-lesson' }))
    fireEvent.click(screen.getByRole('button', { name: 'line 2' }))
    const area = screen.getByLabelText('Bundle text') as HTMLTextAreaElement
    expect(area.selectionStart).toBe('@@@ bundle\n'.length)
    expect(
      screen.getByRole('button', { name: 'Save as drafts' }),
    ).toBeDisabled()
  })

  it('needs the warnings box before saving, then saves', async () => {
    setup()
    const lesson = {
      ...report().lessons[0],
      warnings: [
        { code: 'LINT_FEW_QUIZ', locale: 'fa', line: null, message: '1 quiz' },
      ],
    }
    api.previewImport.mockResolvedValue({
      status: 200,
      report: report({ lessons: [lesson] }),
    })
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    const save = await screen.findByRole('button', { name: 'Save as drafts' })
    await screen.findByText('No errors.')
    expect(save).toBeDisabled()
    fireEvent.click(screen.getByLabelText(/I have read the 1 warning/))
    expect(save).toBeEnabled()
    api.commitImport.mockResolvedValue({
      status: 200,
      report: report({ committed: { chapters: 1, lessons: 1, courses: 1 } }),
    })
    fireEvent.click(save)
    await screen.findByText(/Saved as drafts: 1 lessons/)
    expect(api.commitImport).toHaveBeenCalledWith(3, expect.any(String), true)
  })

  it('marks published lessons as blocked', async () => {
    setup()
    const lesson = { ...report().lessons[0], action: 'blocked' as const }
    api.previewImport.mockResolvedValue({
      status: 200,
      report: report({ lessons: [lesson] }),
    })
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    await screen.findByText('Blocked (published)')
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Save as drafts' }),
      ).toBeDisabled(),
    )
  })
})
