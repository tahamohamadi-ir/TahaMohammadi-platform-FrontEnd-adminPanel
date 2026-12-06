import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createTestQueryClient } from '@/lib/query/client'
import { AuthProvider } from '@/lib/auth/AuthProvider'
import { SignInPage } from '@/pages/SignInPage'

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/**
 * The server answers 401 `AUTH_FAILED` for a wrong password, a non-staff
 * account and a missing or wrong second factor alike, so the panel cannot tell
 * them apart. It used to guess "a code is required" for all of them, which
 * sent an operator with a mistyped password looking for an authenticator.
 */
function stubFailedLogin(message: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((url: string) => {
      const target = String(url)
      if (target.includes('/auth/csrf')) {
        return Promise.resolve(jsonResponse({ csrfToken: 'token' }))
      }
      if (target.includes('/auth/login')) {
        return Promise.resolve(
          jsonResponse({ code: 'AUTH_FAILED', message }, 401),
        )
      }
      return Promise.resolve(jsonResponse({ code: 'AUTH_REQUIRED' }, 401))
    }),
  )
}

function renderSignIn() {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter>
        <AuthProvider>
          <SignInPage />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

async function submitCredentials() {
  fireEvent.change(await screen.findByLabelText('Email'), {
    target: { value: 'admin@example.com' },
  })
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'wrong-password' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
}

describe('SignInPage', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the message the server sent, not a guess about a missing code', async () => {
    stubFailedLogin('Invalid credentials.')
    renderSignIn()
    await submitCredentials()

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Invalid credentials.',
      )
    })
    expect(screen.getByRole('alert')).not.toHaveTextContent(
      /authenticator or recovery code/i,
    )
  })

  it('offers the code field as optional after a failure', async () => {
    stubFailedLogin('Invalid credentials.')
    renderSignIn()

    expect(
      screen.queryByLabelText(/authenticator or recovery code/i),
    ).toBeNull()
    await submitCredentials()

    await waitFor(() => {
      expect(
        screen.getByLabelText(/authenticator or recovery code/i),
      ).toBeInTheDocument()
    })
    expect(
      screen.getByText(/only if two-factor is enabled/i),
    ).toBeInTheDocument()
  })
})
