import { ApiError, apiFetch, sendJson } from './api'

/** The signed-in user. */
export type User = { id: string; username: string; role: 'friend' | 'admin' }

/** An invite as the admin list shows it. */
export type Invite = {
  id: string
  status: 'pending' | 'used' | 'expired'
  usedBy: string | null
  usedAt: string | null
  expiresAt: string
  createdAt: string
}

/** A new invite: the token is only returned this once. */
export type CreatedInvite = { id: string; token: string; expiresAt: string }

/** The signed-in user, or `null` without a valid session. */
export async function getMe(): Promise<User | null> {
  try {
    return await apiFetch<User>('/api/v1/me')
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      return null
    }
    throw err
  }
}

/** Whether the first admin still has to be created. */
export const getSetupNeeded = async () =>
  (await apiFetch<{ needed: boolean }>('/api/v1/setup')).needed

/** Creates the first admin with the `SETUP_TOKEN` secret, signing them in. */
export const setup = (body: { setupToken: string; username: string; password: string }) =>
  sendJson<User>('/api/v1/setup', body)

/** Signs in. */
export const login = (body: { username: string; password: string }) =>
  sendJson<User>('/api/v1/auth/login', body)

/** Creates a friend account through an invite token, signing them in. */
export const register = (body: { invite: string; username: string; password: string }) =>
  sendJson<User>('/api/v1/auth/register', body)

/** Signs out. */
export const logout = () => sendJson<undefined>('/api/v1/auth/logout')

/** Every invite, newest first (admins only). */
export const listInvites = () => apiFetch<Invite[]>('/api/v1/admin/invites')

/** Creates an invite (admins only). */
export const createInvite = () => sendJson<CreatedInvite>('/api/v1/admin/invites')

/** Revokes an unused invite (admins only). */
export const revokeInvite = (id: string) =>
  sendJson<undefined>(`/api/v1/admin/invites/${id}`, undefined, 'DELETE')

/** Link a friend opens to register with `token`. */
export const inviteLink = (token: string) =>
  `${window.location.origin}/register?invite=${encodeURIComponent(token)}`
