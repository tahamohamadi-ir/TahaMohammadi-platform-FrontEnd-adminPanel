import { render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createTestQueryClient } from '@/lib/query/client'
import { AuthProvider } from '@/lib/auth/AuthProvider'
import { PreferencesProvider } from '@/lib/preferences/PreferencesProvider'
import { DashboardPage } from '@/pages/DashboardPage'

const ME = {
  id: 1,
  email: 'admin@example.com',
  displayName: 'Admin',
  isStaff: true,
  mfaEnrolled: true,
  otpVerified: true,
  featureFlags: {},
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function stubDashboard(summary: unknown, health: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((url: string) => {
      if (String(url).includes('/auth/me')) {
        return Promise.resolve(jsonResponse(ME))
      }
      if (String(url).includes('/overview/content-health')) {
        return Promise.resolve(jsonResponse(health))
      }
      return Promise.resolve(jsonResponse(summary))
    }),
  )
}

function renderDashboard() {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter>
        <AuthProvider>
          <DashboardPage />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const SUMMARY = { drafts: 3, published: 12, contentCounts: { article: 10 } }
const HEALTHY = {
  drafts: 7,
  published: 9,
  archived: 0,
  review: 0,
  scheduled: 0,
  incompleteTranslations: 0,
  missingAltMedia: 0,
  orphanMedia: 0,
}

describe('DashboardPage health (ADMIN-140)', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows each count once, with readable type links', async () => {
    stubDashboard(SUMMARY, HEALTHY)
    renderDashboard()
    const articles = await screen.findByRole('link', { name: /10\s*Articles/ })
    expect(articles).toHaveAttribute('href', '/content/article')
    expect(screen.getByText('7')).toBeInTheDocument()
    expect(screen.getByText('9')).toBeInTheDocument()
    expect(screen.getAllByText('Published')).toHaveLength(1)
  })

  it('uses the approved Persian wording when the interface is Persian', async () => {
    localStorage.setItem('admin-locale', 'fa')
    stubDashboard(SUMMARY, { ...HEALTHY, missingAltMedia: 2, orphanMedia: 1 })
    render(
      <PreferencesProvider>
        <QueryClientProvider client={createTestQueryClient()}>
          <MemoryRouter>
            <AuthProvider>
              <DashboardPage />
            </AuthProvider>
          </MemoryRouter>
        </QueryClientProvider>
      </PreferencesProvider>,
    )
    expect(await screen.findByText('نیازمند توجه')).toBeInTheDocument()
    expect(
      screen.getByText('2 فایل رسانه متن جایگزین ندارند'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('یک فایل رسانه در هیچ‌جا استفاده نشده است'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'پیشخوان' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /مقاله‌ها/ })).toHaveAttribute(
      'href',
      '/content/article',
    )
    localStorage.clear()
  })

  it('warns when media health indicators are degraded', async () => {
    stubDashboard(SUMMARY, { ...HEALTHY, missingAltMedia: 2, orphanMedia: 1 })
    renderDashboard()
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/media/i)
    })
  })

  it('shows an error state with retry when the backend is unreachable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (String(url).includes('/auth/me')) {
          return Promise.resolve(jsonResponse(ME))
        }
        return Promise.reject(new TypeError('down'))
      }),
    )
    renderDashboard()
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument()
  })

  it('does not blame the backend when the session still needs a code', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation((url: string) =>
        Promise.resolve(
          String(url).includes('/auth/me')
            ? jsonResponse({ ...ME, mfaEnrolled: true, otpVerified: false })
            : jsonResponse({ code: 'OTP_REQUIRED', message: 'no' }, 403),
        ),
      )
    vi.stubGlobal('fetch', fetchMock)
    renderDashboard()
    await screen.findByText('Admin')
    await waitFor(() => {
      expect(screen.queryByRole('status', { name: /loading/i })).toBeNull()
      expect(screen.queryByText('Loading dashboard…')).toBeNull()
    })
    expect(screen.queryByText('Dashboard unavailable')).toBeNull()
  })
})
