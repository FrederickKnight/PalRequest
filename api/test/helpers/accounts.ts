import { createDb } from '../../src/db/client'
import { hashPassword, sha256Hex } from '../../src/lib/crypto'
import { newId } from '../../src/lib/ids'
import { invites, users, type Role } from '../../src/models'
import { createSession } from '../../src/services/sessions'
import { testEnv } from '../env'

/** `SETUP_TOKEN` of the test bindings (vitest.config.ts). */
export const SETUP_TOKEN = 'test-setup-token'

/** Password every seeded user has. */
export const PASSWORD = 'correct horse battery'

export const db = () => createDb(testEnv.DB)

/** Empties the account tables, children first (D1 enforces foreign keys). */
export async function resetAccounts() {
  await testEnv.DB.batch([
    testEnv.DB.prepare('DELETE FROM request_passives'),
    testEnv.DB.prepare('DELETE FROM requests'),
    testEnv.DB.prepare('DELETE FROM sessions'),
    testEnv.DB.prepare('DELETE FROM invites'),
    testEnv.DB.prepare('DELETE FROM users'),
  ])
}

/** Inserts a user with `PASSWORD` and returns it. */
export async function seedUser(
  username: string,
  role: Role = 'friend',
  inviteId: string | null = null,
) {
  // 1 iteración: los tests no necesitan un hash caro y así corren rápido.
  const user = {
    id: newId(),
    username,
    usernameKey: username.toLowerCase(),
    passwordHash: await hashPassword(PASSWORD, 1),
    role,
    inviteId,
    createdAt: new Date(0),
  }
  await db().insert(users).values(user)
  return user
}

/** A user plus the `Cookie` header of a fresh session of theirs. */
export async function signedInUser(username: string, role: Role = 'friend') {
  const user = await seedUser(username, role)
  const token = await createSession(db(), user.id, Date.now())
  return { user, cookie: `session=${token}` }
}

/** Inserts an invite by `adminId` and returns its token. */
export async function seedInvite(
  adminId: string,
  { expiresAt = Date.now() + 60_000, usedAt = null as number | null, createdAt = 0 } = {},
) {
  const token = `invite-${newId()}`
  await db()
    .insert(invites)
    .values({
      id: await sha256Hex(token),
      createdBy: adminId,
      usedAt: usedAt === null ? null : new Date(usedAt),
      expiresAt: new Date(expiresAt),
      createdAt: new Date(createdAt),
    })
  return token
}

/** Value of the session cookie a response sets, or `undefined`. */
export function sessionCookieOf(res: Response): string | undefined {
  return /(?:^|,\s*)session=([^;]*)/.exec(res.headers.get('set-cookie') ?? '')?.[1]
}
