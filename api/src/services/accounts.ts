import { and, eq, gt, isNull } from 'drizzle-orm'
import type { Db } from '../db/client'
import { constantTimeEqual, hashPassword, sha256Hex, verifyPassword } from '../lib/crypto'
import { isUniqueViolation } from '../lib/db-errors'
import { AppError } from '../lib/errors'
import { newId } from '../lib/ids'
import { invites, users, type Role, type User } from '../models'
import type { LoginBody, RegisterBody, SetupBody, UserDto } from '../schemas/accounts'
import { createSession } from './sessions'

/** What the account services need. */
export type AccountDeps = { db: Db; now: number }

/** A user who has just signed in, plus the session token for the cookie. */
export type SignedIn = { user: UserDto; token: string }

const usernameKey = (username: string) => username.toLowerCase()

const toDto = (user: Pick<User, 'id' | 'username' | 'role'>): UserDto => ({
  id: user.id,
  username: user.username,
  role: user.role,
})

const usernameTaken = () => new AppError(409, 'username_taken', 'That username is already taken')
const inviteInvalid = () =>
  new AppError(400, 'invite_invalid', 'This invite link is invalid, expired or already used')

function newUser(
  username: string,
  passwordHash: string,
  role: Role,
  inviteId: string | null,
  now: number,
) {
  return {
    id: newId(),
    username,
    usernameKey: usernameKey(username),
    passwordHash,
    role,
    inviteId,
    createdAt: new Date(now),
  }
}

/** Whether the site still has no account, so `/setup` can create the first admin. */
export async function isSetupNeeded(db: Db): Promise<boolean> {
  const any = await db.select({ id: users.id }).from(users).limit(1).get()
  return !any
}

/**
 * Creates the first admin and signs them in. Refuses a wrong `setupToken` (403) and any call once
 * an account exists (409). A missing `SETUP_TOKEN` secret is a misconfiguration and throws.
 */
export async function setupAdmin(
  { db, now }: AccountDeps,
  secret: string | undefined,
  input: SetupBody,
): Promise<SignedIn> {
  if (!secret) {
    throw new Error('SETUP_TOKEN is not configured')
  }
  // Se comparan los hashes: misma longitud siempre, así la comparación no filtra la del secreto.
  if (!constantTimeEqual(await sha256Hex(input.setupToken), await sha256Hex(secret))) {
    throw new AppError(403, 'setup_token_invalid', 'Wrong setup token')
  }
  if (!(await isSetupNeeded(db))) {
    throw new AppError(409, 'setup_done', 'The admin account already exists')
  }
  // Dos setups simultáneos podrían crear dos admins; solo el autor tiene el token, así que se asume.
  const user = newUser(input.username, await hashPassword(input.password), 'admin', null, now)
  await db.insert(users).values(user)
  return { user: toDto(user), token: await createSession(db, user.id, now) }
}

/** Signs in with username (any casing) and password; both failures answer the same 401. */
export async function login({ db, now }: AccountDeps, input: LoginBody): Promise<SignedIn> {
  const user = await db
    .select()
    .from(users)
    .where(eq(users.usernameKey, usernameKey(input.username)))
    .get()
  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw new AppError(401, 'invalid_credentials', 'Wrong username or password')
  }
  return { user: toDto(user), token: await createSession(db, user.id, now) }
}

/**
 * Registers a friend through an invite and signs them in. The user and the invite's `used_at` are
 * written in one batch; the unique `users.invite_id` makes a second use fail even in a race.
 */
export async function register({ db, now }: AccountDeps, input: RegisterBody): Promise<SignedIn> {
  const inviteId = await sha256Hex(input.invite)
  const invite = await db
    .select({ id: invites.id })
    .from(invites)
    .where(
      and(eq(invites.id, inviteId), isNull(invites.usedAt), gt(invites.expiresAt, new Date(now))),
    )
    .get()
  if (!invite) {
    throw inviteInvalid()
  }
  const user = newUser(input.username, await hashPassword(input.password), 'friend', inviteId, now)
  try {
    await db.batch([
      db.insert(users).values(user),
      db
        .update(invites)
        .set({ usedAt: new Date(now) })
        .where(eq(invites.id, inviteId)),
    ])
  } catch (err) {
    if (isUniqueViolation(err, 'users.username_key')) {
      throw usernameTaken()
    }
    if (isUniqueViolation(err, 'users.invite_id')) {
      throw inviteInvalid()
    }
    throw err
  }
  return { user: toDto(user), token: await createSession(db, user.id, now) }
}
