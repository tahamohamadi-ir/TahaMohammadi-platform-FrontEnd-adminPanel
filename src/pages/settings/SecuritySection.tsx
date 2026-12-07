import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { Notice, TextField } from '@/components/ui/primitives'
import { AdminApiError } from '@/lib/api/auth'
import {
  changePassword,
  confirmMfa,
  disableMfa,
  getMfaStatus,
} from '@/lib/api/security'
import { useAuth } from '@/lib/auth/AuthProvider'

function messageOf(caught: unknown, fallback: string): string {
  return caught instanceof AdminApiError ? caught.message : fallback
}

/** Own-account security: change password, and turn two-step sign-in on or
 * off. The server enforces every rule (current password, password strength,
 * a valid authenticator or recovery code); this only asks and reports. */
export function SecuritySection() {
  const { refresh } = useAuth()
  const queryClient = useQueryClient()
  const status = useQuery({ queryKey: ['mfa-status'], queryFn: getMfaStatus })

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [repeatPassword, setRepeatPassword] = useState('')
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [passwordPending, setPasswordPending] = useState(false)

  const [code, setCode] = useState('')
  const [mfaError, setMfaError] = useState<string | null>(null)
  const [mfaPending, setMfaPending] = useState(false)
  const [acceptOff, setAcceptOff] = useState(false)
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)

  async function submitPassword(event: FormEvent) {
    event.preventDefault()
    setPasswordMessage(null)
    setPasswordError(null)
    if (newPassword !== repeatPassword) {
      setPasswordError('The new password and its repeat do not match.')
      return
    }
    setPasswordPending(true)
    try {
      await changePassword({ currentPassword, newPassword })
      setPasswordMessage('Password changed. You stay signed in on this device.')
      setCurrentPassword('')
      setNewPassword('')
      setRepeatPassword('')
    } catch (caught) {
      setPasswordError(messageOf(caught, 'Could not change the password.'))
    } finally {
      setPasswordPending(false)
    }
  }

  async function submitMfa(event: FormEvent, enable: boolean) {
    event.preventDefault()
    setMfaError(null)
    setMfaPending(true)
    try {
      if (enable) {
        const result = await confirmMfa(code.trim())
        setRecoveryCodes(result.codes)
      } else {
        await disableMfa(code.trim())
        setRecoveryCodes(null)
      }
      setCode('')
      setAcceptOff(false)
      await queryClient.invalidateQueries({ queryKey: ['mfa-status'] })
      await refresh()
    } catch (caught) {
      setMfaError(
        messageOf(
          caught,
          enable
            ? 'Could not enable two-step sign-in.'
            : 'Could not disable it.',
        ),
      )
    } finally {
      setMfaPending(false)
    }
  }

  const mfa = status.data

  return (
    <section aria-labelledby="security-title" className="admin-panel">
      <h2 id="security-title">Security</h2>

      <h3>Change password</h3>
      <form onSubmit={(event) => void submitPassword(event)}>
        <TextField
          id="current-password"
          label="Current password"
          type="password"
          value={currentPassword}
          onChange={setCurrentPassword}
        />
        <TextField
          id="new-password"
          label="New password"
          type="password"
          value={newPassword}
          onChange={setNewPassword}
        />
        <TextField
          id="repeat-password"
          label="Repeat new password"
          type="password"
          value={repeatPassword}
          onChange={setRepeatPassword}
        />
        {passwordError ? (
          <Notice tone="error" title="Password not changed">
            {passwordError}
          </Notice>
        ) : null}
        {passwordMessage ? (
          <Notice tone="success" title="Done">
            {passwordMessage}
          </Notice>
        ) : null}
        <p>
          <button
            type="submit"
            className="admin-button"
            disabled={
              passwordPending ||
              !currentPassword ||
              !newPassword ||
              !repeatPassword
            }
          >
            {passwordPending ? 'Changing…' : 'Change password'}
          </button>
        </p>
      </form>

      <h3>Two-step sign-in</h3>
      {status.isPending ? <p className="muted">Loading…</p> : null}
      {status.error ? (
        <Notice tone="error" title="Two-step status unavailable">
          The backend did not answer.
        </Notice>
      ) : null}

      {recoveryCodes ? (
        <Notice tone="warning" title="Save your recovery codes now">
          They are shown once. Each works one time if you lose the
          authenticator.
          <ul dir="ltr">
            {recoveryCodes.map((item) => (
              <li key={item}>
                <code>{item}</code>
              </li>
            ))}
          </ul>
        </Notice>
      ) : null}

      {mfa?.enrolled ? (
        <form onSubmit={(event) => void submitMfa(event, false)}>
          <p>
            Two-step sign-in is <strong>on</strong>. Unused recovery codes:{' '}
            {mfa.unusedRecoveryCodes}.
          </p>
          <Notice tone="warning" title="Turning it off blocks the panel">
            Content pages need two-step sign-in. While it is off you can only
            use Settings, until you turn it on again with a new key.
          </Notice>
          <p>
            <label>
              <input
                type="checkbox"
                checked={acceptOff}
                onChange={(event) => setAcceptOff(event.target.checked)}
              />{' '}
              I understand, turn it off
            </label>
          </p>
          <TextField
            id="mfa-disable-code"
            label="Authenticator or recovery code (to turn it off)"
            value={code}
            onChange={setCode}
          />
          {mfaError ? (
            <Notice tone="error" title="Not changed">
              {mfaError}
            </Notice>
          ) : null}
          <p>
            <button
              type="submit"
              className="admin-button admin-button--secondary"
              disabled={mfaPending || !acceptOff || code.trim().length < 6}
            >
              Turn off two-step sign-in
            </button>
          </p>
        </form>
      ) : mfa ? (
        <form onSubmit={(event) => void submitMfa(event, true)}>
          <p>
            Two-step sign-in is <strong>off</strong>. Add this key to an
            authenticator app, then enter the 6-digit code it shows.
          </p>
          <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-6 gap-y-1.5 text-sm">
            <dt className="muted">Secret key</dt>
            <dd className="m-0" dir="ltr">
              <code>{mfa.manualSecret}</code>
            </dd>
            {mfa.configUrl ? (
              <>
                <dt className="muted">Setup link</dt>
                <dd className="m-0" dir="ltr">
                  <a href={mfa.configUrl}>Open in authenticator</a>
                </dd>
              </>
            ) : null}
          </dl>
          <TextField
            id="mfa-enable-code"
            label="Code from the app"
            value={code}
            onChange={setCode}
          />
          {mfaError ? (
            <Notice tone="error" title="Not enabled">
              {mfaError}
            </Notice>
          ) : null}
          <p>
            <button
              type="submit"
              className="admin-button"
              disabled={mfaPending || code.trim().length < 6}
            >
              Turn on two-step sign-in
            </button>
          </p>
        </form>
      ) : null}
    </section>
  )
}
