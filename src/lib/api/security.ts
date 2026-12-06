import { adminJson } from '@/lib/api/auth'

/** Own-account security: password change and two-step sign-in (TOTP). The
 * backend owns every rule; these are thin typed calls. */

export interface MfaStatus {
  enrolled: boolean
  otpVerified: boolean
  unusedRecoveryCodes: number
  configUrl?: string | null
  manualSecret?: string | null
}

const JSON_HEADERS = { 'Content-Type': 'application/json' }

export function getMfaStatus(): Promise<MfaStatus> {
  return adminJson<MfaStatus>('/auth/mfa/status')
}

/** Confirms the pending authenticator; answers one-time recovery codes. */
export function confirmMfa(otpToken: string): Promise<{ codes: string[] }> {
  return adminJson<{ codes: string[] }>('/auth/mfa/confirm', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ otpToken }),
  })
}

/** Needs a current authenticator code or an unused recovery code. */
export function disableMfa(otpToken: string): Promise<{ ok: boolean }> {
  return adminJson<{ ok: boolean }>('/auth/mfa/disable', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ otpToken }),
  })
}

export function changePassword(payload: {
  currentPassword: string
  newPassword: string
}): Promise<{ ok: boolean }> {
  return adminJson<{ ok: boolean }>('/auth/change-password', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  })
}
