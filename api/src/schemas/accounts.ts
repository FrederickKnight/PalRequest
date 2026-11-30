import { z } from 'zod'

/** A new username: 3 to 24 letters, digits, `_` or `-`. */
export const username = z.string().regex(/^[A-Za-z0-9_-]{3,24}$/, '3 to 24 letters, digits, _ or -')

/** A new password: 8 to 128 characters. */
export const password = z.string().min(8).max(128)

/** `POST /api/v1/setup`: the first admin account, unlocked by the `SETUP_TOKEN` secret. */
export const setupBody = z.object({
  setupToken: z.string().min(1).max(256),
  username,
  password,
})

/** `POST /api/v1/auth/login`. Loose limits: a wrong value answers `invalid_credentials`. */
export const loginBody = z.object({
  username: z.string().min(1).max(128),
  password: z.string().min(1).max(128),
})

/** `POST /api/v1/auth/register`: a new friend account through an invite token. */
export const registerBody = z.object({
  invite: z.string().min(1).max(256),
  username,
  password,
})

/** `DELETE /api/v1/admin/invites/:id`: the invite id is the hex SHA-256 of its token. */
export const inviteParams = z.object({ id: z.string().regex(/^[0-9a-f]{64}$/) })

/** The signed-in user, as the API returns it. */
export type UserDto = { id: string; username: string; role: 'friend' | 'admin' }

/** An invite as the admin list shows it. */
export type InviteDto = {
  id: string
  status: 'pending' | 'used' | 'expired'
  usedBy: string | null
  usedAt: string | null
  expiresAt: string
  createdAt: string
}

/** Answer of `POST /api/v1/admin/invites`: the token is shown only this once. */
export type CreatedInviteDto = { id: string; token: string; expiresAt: string }

export type SetupBody = z.infer<typeof setupBody>
export type LoginBody = z.infer<typeof loginBody>
export type RegisterBody = z.infer<typeof registerBody>
