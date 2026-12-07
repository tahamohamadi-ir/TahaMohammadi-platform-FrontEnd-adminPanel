import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthProvider } from '@/lib/auth/AuthProvider'
import { createTestQueryClient } from '@/lib/query/client'
import { SecuritySection } from '@/pages/settings/SecuritySection'

const ME = {
  id: 1,
  email: 'admin@example.com',
  displayName: 'Admin',
  isStaff: true,
  mfaEnrolled: true,
  otpVerified: true,
  featureFlags: {},
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

type Call = { url: string; body: Record<string, unknown> | null }

function stub(
  mfa: Record<string, unknown>,
  respond: (url: string) => Response | null = () => null,
) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url.includes('/auth/me')) return Promise.resolve(json(ME))
        if (url.includes('/auth/csrf'))
          return Promise.resolve(json({ csrfToken: 't' }))
        if (url.includes('/auth/mfa/status')) return Promise.resolve(json(mfa))
        calls.push({
          url,
          body: init?.body
            ? (JSON.parse(String(init.body)) as Call['body'])
            : null,
        })
        return Promise.resolve(respond(url) ?? json({ ok: true }))
      }),
  )
  return calls
}

function renderSection() {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter>
        <AuthProvider>
          <SecuritySection />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('SecuritySection', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  it('changes the password and clears the fields', async () => {
    const calls = stub({
      enrolled: true,
      otpVerified: true,
      unusedRecoveryCodes: 3,
    })
    renderSection()
    fireEvent.change(screen.getByLabelText('Current password'), {
      target: { value: 'old-pass' },
    })
    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: 'new-long-pass' },
    })
    fireEvent.change(screen.getByLabelText('Repeat new password'), {
      target: { value: 'new-long-pass' },
    })
    fireEvent.click(screen.getByRole('button', { name: /change password/i }))
    expect(await screen.findByText(/password changed/i)).toBeInTheDocument()
    expect(calls.find((c) => c.url.includes('change-password'))?.body).toEqual({
      currentPassword: 'old-pass',
      newPassword: 'new-long-pass',
    })
    expect(screen.getByLabelText('Current password')).toHaveValue('')
  })

  it('refuses a mismatched repeat without calling the server', async () => {
    const calls = stub({
      enrolled: true,
      otpVerified: true,
      unusedRecoveryCodes: 3,
    })
    renderSection()
    fireEvent.change(screen.getByLabelText('Current password'), {
      target: { value: 'old-pass' },
    })
    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: 'one-long-pass' },
    })
    fireEvent.change(screen.getByLabelText('Repeat new password'), {
      target: { value: 'two-long-pass' },
    })
    fireEvent.click(screen.getByRole('button', { name: /change password/i }))
    expect(await screen.findByText(/do not match/i)).toBeInTheDocument()
    expect(calls.some((c) => c.url.includes('change-password'))).toBe(false)
  })

  it('shows the server reason when the password is rejected', async () => {
    stub(
      { enrolled: true, otpVerified: true, unusedRecoveryCodes: 3 },
      (url) =>
        url.includes('change-password')
          ? json(
              { code: 'VALIDATION', message: 'The current password is wrong.' },
              400,
            )
          : null,
    )
    renderSection()
    fireEvent.change(screen.getByLabelText('Current password'), {
      target: { value: 'x' },
    })
    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: 'y' },
    })
    fireEvent.change(screen.getByLabelText('Repeat new password'), {
      target: { value: 'y' },
    })
    fireEvent.click(screen.getByRole('button', { name: /change password/i }))
    expect(
      await screen.findByText(/current password is wrong/i),
    ).toBeInTheDocument()
  })

  it('turns two-step sign-in off with a code when it is on', async () => {
    const calls = stub({
      enrolled: true,
      otpVerified: true,
      unusedRecoveryCodes: 8,
    })
    renderSection()
    expect(
      await screen.findByText(/unused recovery codes: 8/i),
    ).toBeInTheDocument()
    const button = screen.getByRole('button', { name: /turn off two-step/i })
    expect(button).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/authenticator or recovery code/i), {
      target: { value: '123456' },
    })
    expect(button).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox', { name: /i understand/i }))
    fireEvent.click(button)
    await waitFor(() => {
      expect(calls.find((c) => c.url.includes('mfa/disable'))?.body).toEqual({
        otpToken: '123456',
      })
    })
  })

  it('turns it on: shows the key, confirms the code, then recovery codes once', async () => {
    const calls = stub(
      {
        enrolled: false,
        otpVerified: false,
        unusedRecoveryCodes: 0,
        manualSecret: 'ABCDEFGH',
        configUrl: 'otpauth://totp/x',
      },
      (url) =>
        url.includes('mfa/confirm')
          ? json({ ok: true, codes: ['aaaa-bbbb'] })
          : null,
    )
    renderSection()
    expect(await screen.findByText('ABCDEFGH')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/code from the app/i), {
      target: { value: '654321' },
    })
    fireEvent.click(screen.getByRole('button', { name: /turn on two-step/i }))
    expect(await screen.findByText('aaaa-bbbb')).toBeInTheDocument()
    expect(calls.find((c) => c.url.includes('mfa/confirm'))?.body).toEqual({
      otpToken: '654321',
    })
  })
})
