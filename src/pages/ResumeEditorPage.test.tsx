import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PreferencesProvider } from '@/lib/preferences/PreferencesProvider'
import { ResumeEditorPage } from '@/pages/ResumeEditorPage'

describe('ResumeEditorPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('loads an existing resume and saves a draft with If-Match', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation((url: string, init?: RequestInit) => {
        if (init?.method === 'PUT') {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                id: 1,
                variant: 'academic',
                locale: 'en',
                title: 'Academic CV (EN)',
                status: 'draft',
                updatedAt: '2026-12-19T12:00:00Z',
                publishedAt: null,
                data: {
                  header: { fullName: 'Taha Mohammadi' },
                  summary: 'Updated',
                },
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } },
            ),
          )
        }
        if (url.includes('/resumes/academic/en')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                id: 1,
                variant: 'academic',
                locale: 'en',
                title: 'Academic CV (EN)',
                status: 'draft',
                updatedAt: '2026-12-19T10:00:00Z',
                publishedAt: null,
                data: {
                  header: { fullName: 'Taha Mohammadi' },
                  summary: 'Hello',
                },
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } },
            ),
          )
        }
        return Promise.resolve(new Response('[]', { status: 200 }))
      })
    vi.stubGlobal('fetch', fetchMock)

    render(
      <PreferencesProvider>
        <ResumeEditorPage />
      </PreferencesProvider>,
    )

    await waitFor(() => {
      expect(screen.getByDisplayValue('Taha Mohammadi')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /save draft/i }))

    await waitFor(() => {
      expect(screen.getByText(/draft saved/i)).toBeInTheDocument()
    })
    const putCall = fetchMock.mock.calls.find(
      ([, init]) => init?.method === 'PUT',
    )
    expect(putCall).toBeTruthy()
    expect(new Headers(putCall?.[1]?.headers).get('If-Match')).toBe(
      '2026-12-19T10:00:00Z',
    )
  })
})
