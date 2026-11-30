import { desc, eq } from 'drizzle-orm'
import type { Db } from '../db/client'
import { randomToken, sha256Hex } from '../lib/crypto'
import { AppError } from '../lib/errors'
import { toIso } from '../lib/time'
import { invites, users } from '../models'
import type { CreatedInviteDto, InviteDto } from '../schemas/accounts'

/** How long an invite link stays valid. */
export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000

/** Creates an invite on behalf of `adminId`; the token is returned once and only its hash is kept. */
export async function createInvite(
  db: Db,
  adminId: string,
  now: number,
): Promise<CreatedInviteDto> {
  const token = randomToken()
  const id = await sha256Hex(token)
  const expiresAt = now + INVITE_TTL_MS
  await db.insert(invites).values({
    id,
    createdBy: adminId,
    expiresAt: new Date(expiresAt),
    createdAt: new Date(now),
  })
  return { id, token, expiresAt: toIso(expiresAt) }
}

/** Every invite, newest first, with who used it. */
export async function listInvites(db: Db, now: number): Promise<InviteDto[]> {
  const rows = await db
    .select({
      id: invites.id,
      usedAt: invites.usedAt,
      expiresAt: invites.expiresAt,
      createdAt: invites.createdAt,
      usedBy: users.username,
    })
    .from(invites)
    .leftJoin(users, eq(users.inviteId, invites.id))
    .orderBy(desc(invites.createdAt))
  return rows.map((row) => ({
    id: row.id,
    status: row.usedAt ? 'used' : row.expiresAt.getTime() <= now ? 'expired' : 'pending',
    usedBy: row.usedBy,
    usedAt: row.usedAt ? toIso(row.usedAt.getTime()) : null,
    expiresAt: toIso(row.expiresAt.getTime()),
    createdAt: toIso(row.createdAt.getTime()),
  }))
}

/** Deletes an unused invite, so its link stops working. A used invite stays as a record (409). */
export async function revokeInvite(db: Db, id: string): Promise<void> {
  const invite = await db
    .select({ usedAt: invites.usedAt })
    .from(invites)
    .where(eq(invites.id, id))
    .get()
  if (!invite) {
    throw new AppError(404, 'invite_not_found', 'Unknown invite')
  }
  if (invite.usedAt) {
    throw new AppError(409, 'invite_used', 'This invite was already used')
  }
  await db.delete(invites).where(eq(invites.id, id))
}
