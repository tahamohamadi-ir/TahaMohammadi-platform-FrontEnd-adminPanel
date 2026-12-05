import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthProvider } from '@/lib/auth/AuthProvider'
import { createTestQueryClient } from '@/lib/query/client'
import { PageBuilderPage } from '@/pages/PageBuilderPage'
import { PagesListPage } from '@/pages/PagesListPage'

const ME = {
  id: 1,
  email: 'admin@example.com',
  displayName: 'Admin',
  isStaff: true,
  mfaEnrolled: true,
  otpVerified: true,
  featureFlags: {},
}

const SCHEMA = {
  kind: 'page',
  sectionLayouts: [],
  blockTypes: [
    {
      type: 'page_hero',
      labelFa: 'هیرو',
      required: ['title'],
      fields: [{ key: 'title', label: 'Headline', type: 'text' }],
    },
    {
      type: 'pull_quote',
      labelFa: 'نقل‌قول',
      required: ['body'],
      fields: [{ key: 'body', label: 'Quote', type: 'textarea' }],
    },
  ],
}

function section(type: string, settings: Record<string, unknown>) {
  return {
    id: 1,
    position: 0,
    layout: '1col',
    ratio: '',
    enabled: true,
    blocks: [{ id: 1, position: 0, blockType: type, settings, enabled: true }],
  }
}

function detail(over: Record<string, unknown> = {}) {
  return {
    id: 7,
    key: 'page-home-en',
    kind: 'page',
    locale: 'en',
    title: 'Home',
    status: 'draft',
    publishedAt: null,
    createdAt: '2026-11-14T00:00:00Z',
    updatedAt: '2026-11-14T00:00:00Z',
    sections: [section('page_hero', { title: 'Hello' })],
    ...over,
  }
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function mockApi(handlers: Record<string, (init?: RequestInit) => Response>) {
  const calls: { url: string; method: string; body?: string }[] = []
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        calls.push({
          url,
          method: init?.method ?? 'GET',
          body: typeof init?.body === 'string' ? init.body : undefined,
        })
        if (url.includes('/auth/me')) return Promise.resolve(jsonResponse(ME))
        if (url.includes('/auth/csrf'))
          return Promise.resolve(jsonResponse({ csrfToken: 'test-token' }))
        for (const [part, handler] of Object.entries(handlers)) {
          if (url.includes(part)) return Promise.resolve(handler(init))
        }
        return Promise.resolve(jsonResponse({}, 404))
      }),
  )
  return calls
}

function renderBuilder() {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter initialEntries={['/pages/7']}>
        <AuthProvider>
          <Routes>
            <Route path="/pages/:id" element={<PageBuilderPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('PageBuilderPage', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  it('lists sections with the schema label and a summary', async () => {
    mockApi({
      '/composition/schema': () => jsonResponse(SCHEMA),
      '/composition/7': () => jsonResponse(detail()),
    })
    renderBuilder()
    expect(
      await screen.findByRole('listitem', { name: /Section 1: هیرو/ }),
    ).toBeTruthy()
    expect(screen.getByText(/Hello/)).toBeTruthy()
  })

  it('adds a section and moves it up', async () => {
    mockApi({
      '/composition/schema': () => jsonResponse(SCHEMA),
      '/composition/7': () => jsonResponse(detail()),
    })
    renderBuilder()
    await screen.findByRole('listitem', { name: /Section 1/ })
    fireEvent.change(screen.getByLabelText('Add a section'), {
      target: { value: 'pull_quote' },
    })
    expect(
      await screen.findByRole('listitem', { name: /Section 2: نقل‌قول/ }),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Move section 2 up' }))
    expect(
      await screen.findByRole('listitem', { name: /Section 1: نقل‌قول/ }),
    ).toBeTruthy()
  })

  it('does not offer a second hero', async () => {
    mockApi({
      '/composition/schema': () => jsonResponse(SCHEMA),
      '/composition/7': () => jsonResponse(detail()),
    })
    renderBuilder()
    await screen.findByRole('listitem', { name: /Section 1/ })
    const hero = screen.getByRole('option', { name: /هیرو/ })
    expect((hero as HTMLOptionElement).disabled).toBe(true)
  })

  it('edits a field and publishes only after confirmation', async () => {
    const calls = mockApi({
      '/composition/schema': () => jsonResponse(SCHEMA),
      '/composition/7': (init) =>
        init?.method === 'PUT'
          ? jsonResponse(detail({ status: 'published' }))
          : jsonResponse(detail()),
    })
    renderBuilder()
    await screen.findByRole('listitem', { name: /Section 1/ })
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    fireEvent.change(screen.getByLabelText(/Headline/), {
      target: { value: 'New headline' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
    expect(calls.some((call) => call.method === 'PUT')).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Yes, publish' }))
    await waitFor(() =>
      expect(calls.some((call) => call.method === 'PUT')).toBe(true),
    )
    const put = calls.find((call) => call.method === 'PUT')
    const body = JSON.parse(put?.body ?? '{}')
    expect(body.status).toBe('published')
    expect(body.sections[0].blocks[0].settings.title).toBe('New headline')
  })

  it('blocks publishing while a required field is empty', async () => {
    mockApi({
      '/composition/schema': () => jsonResponse(SCHEMA),
      '/composition/7': () =>
        jsonResponse(detail({ sections: [section('page_hero', {})] })),
    })
    renderBuilder()
    await screen.findByText(/Complete these fields/)
    expect(
      (screen.getByRole('button', { name: 'Publish' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)
  })

  it('offers the conflict choices on a 409', async () => {
    mockApi({
      '/composition/schema': () => jsonResponse(SCHEMA),
      '/composition/7': (init) =>
        init?.method === 'PUT'
          ? jsonResponse(
              {
                code: 'STALE_REVISION',
                message: 'Changed by someone else.',
                currentUpdatedAt: '2026-11-14T01:00:00Z',
              },
              409,
            )
          : jsonResponse(detail()),
    })
    renderBuilder()
    await screen.findByRole('listitem', { name: /Section 1/ })
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    fireEvent.change(screen.getByLabelText(/Headline/), {
      target: { value: 'Edited' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }))
    expect(await screen.findByText('Changed elsewhere')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reload latest' })).toBeTruthy()
  })
})

function renderList() {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter initialEntries={['/pages']}>
        <AuthProvider>
          <Routes>
            <Route path="/pages" element={<PagesListPage />} />
            <Route path="/pages/:id" element={<p>builder opened</p>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('PagesListPage', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  const LIST = {
    items: [
      {
        id: 1,
        key: 'page-home-fa',
        kind: 'page',
        locale: 'fa',
        title: 'خانه',
        status: 'published',
        publishedAt: null,
        updatedAt: '2026-11-14T00:00:00Z',
      },
    ],
    page: 1,
    pageSize: 100,
    total: 1,
  }

  it('shows one row per slug and offers the missing language', async () => {
    const calls = mockApi({ '/composition?': () => jsonResponse(LIST) })
    renderList()
    expect(await screen.findByRole('rowheader', { name: 'home' })).toBeTruthy()
    expect(
      screen.getByRole('button', { name: 'Create from Persian' }),
    ).toBeTruthy()
    expect(calls.some((call) => call.url.includes('kind=page'))).toBe(true)
  })

  it('rejects an address with capitals or spaces', async () => {
    mockApi({ '/composition?': () => jsonResponse(LIST) })
    renderList()
    await screen.findByRole('rowheader', { name: 'home' })
    fireEvent.change(screen.getByLabelText('Address'), {
      target: { value: 'Bad Slug' },
    })
    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: 'Bad' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create page' }))
    expect(
      await screen.findByText(
        'Use lowercase letters, digits and hyphens only.',
      ),
    ).toBeTruthy()
  })

  it('creates a page and opens the builder', async () => {
    const calls = mockApi({
      '/composition?': () => jsonResponse(LIST),
      '/composition': (init) =>
        init?.method === 'POST'
          ? jsonResponse({ ...LIST.items[0], id: 9, sections: [] }, 201)
          : jsonResponse(LIST),
    })
    renderList()
    await screen.findByRole('rowheader', { name: 'home' })
    fireEvent.change(screen.getByLabelText('Address'), {
      target: { value: 'now' },
    })
    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: 'Now' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create page' }))
    expect(await screen.findByText('builder opened')).toBeTruthy()
    const post = calls.find((call) => call.method === 'POST')
    expect(JSON.parse(post?.body ?? '{}')).toMatchObject({
      key: 'page-now-fa',
      kind: 'page',
      status: 'draft',
    })
  })
})
