import { and, eq, gt } from 'drizzle-orm'
import type { Db } from '../db/client'
import { randomToken, sha256Hex } from '../lib/crypto'
import { SESSION_TTL_MS } from '../lib/session-cookie'
import { sessions, users } from '../models'
import type { UserDto } from '../schemas/accounts'

/** Opens a session for `userId` and returns the token for the cookie; only its hash is stored. */
export async function createSession(db: Db, userId: string, now: number): Promise<string> {
  const token = randomToken()
  await db.insert(sessions).values({
    id: await sha256Hex(token),
    userId,
    expiresAt: new Date(now + SESSION_TTL_MS),
    createdAt: new Date(now),
  })
  return token
}

/** User behind a session token, or `null` when the token is unknown or expired. */
export async function getSessionUser(db: Db, token: string, now: number): Promise<UserDto | null> {
  const row = await db
    .select({ id: users.id, username: users.username, role: users.role })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.id, await sha256Hex(token)), gt(sessions.expiresAt, new Date(now))))
    .get()
  return row ?? null
}

/** Ends the session of a token; an unknown token is ignored. */
export async function deleteSession(db: Db, token: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.id, await sha256Hex(token)))
}
