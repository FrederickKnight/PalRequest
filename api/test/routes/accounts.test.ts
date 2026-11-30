import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../src/app'
import { invites, sessions, users } from '../../src/models'
import { testEnv } from '../env'
import {
  db,
  PASSWORD,
  resetAccounts,
  seedInvite,
  seedUser,
  sessionCookieOf,
  SETUP_TOKEN,
  signedInUser,
} from '../helpers/accounts'
import { sha256Hex } from '../../src/lib/crypto'

const app = createApp()

const send = (
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
  env = testEnv,
) =>
  app.request(
    `/api/v1${path}`,
    {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    },
    env,
  )

beforeEach(async () => {
  await resetAccounts()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('GET /setup', () => {
  it('says setup is needed while there is no account, and not afterwards', async () => {
    expect(await (await send('GET', '/setup')).json()).toEqual({ needed: true })

    await seedUser('alice')

    expect(await (await send('GET', '/setup')).json()).toEqual({ needed: false })
  })
})

describe('POST /setup', () => {
  const body = { setupToken: SETUP_TOKEN, username: 'Boss', password: PASSWORD }

  it('creates the first admin, signs them in and stores only hashes', async () => {
    const res = await send('POST', '/setup', body)

    expect(res.status).toBe(201)
    const user = await res.json<{ id: string }>()
    expect(user).toEqual({ id: user.id, username: 'Boss', role: 'admin' })
    const setCookie = res.headers.get('set-cookie') ?? ''
    expect(setCookie).toContain('HttpOnly')
    expect(setCookie).toContain('Secure')
    expect(setCookie).toContain('SameSite=Lax')
    expect(setCookie).toContain('Path=/')

    const token = sessionCookieOf(res) ?? ''
    const stored = await db().select().from(sessions).get()
    expect(stored?.id).toBe(await sha256Hex(token))
    const row = await db().select().from(users).get()
    expect(row?.passwordHash).toMatch(/^pbkdf2\$/)
    expect(row?.passwordHash).not.toContain(PASSWORD)
  })

  it('refuses a wrong setup token', async () => {
    const res = await send('POST', '/setup', { ...body, setupToken: 'guess' })

    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({
      error: { code: 'setup_token_invalid', message: 'Wrong setup token' },
    })
  })

  it('refuses once an account exists', async () => {
    await seedUser('alice')

    const res = await send('POST', '/setup', body)

    expect(res.status).toBe(409)
    expect(await res.json()).toMatchObject({ error: { code: 'setup_done' } })
  })

  it('fails loudly when the SETUP_TOKEN secret is not configured', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})

    const res = await send('POST', '/setup', body, {}, { ...testEnv, SETUP_TOKEN: '' })

    expect(res.status).toBe(500)
    expect(log).toHaveBeenCalledOnce()
  })

  it('validates the username and password', async () => {
    const res = await send('POST', '/setup', { ...body, username: 'a b', password: 'short' })

    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({
      error: {
        code: 'validation_failed',
        details: [{ path: 'body.username' }, { path: 'body.password' }],
      },
    })
  })
})

describe('POST /auth/login', () => {
  it('signs in with the username in any casing', async () => {
    const alice = await seedUser('Alice')

    const res = await send('POST', '/auth/login', { username: 'aLiCe', password: PASSWORD })

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ id: alice.id, username: 'Alice', role: 'friend' })
    expect(sessionCookieOf(res)).toBeTruthy()
  })

  it.each([
    ['a wrong password', 'alice', 'not the password'],
    ['an unknown username', 'nobody', PASSWORD],
  ])('answers the same 401 for %s', async (_case, username, password) => {
    await seedUser('alice')

    const res = await send('POST', '/auth/login', { username, password })

    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({
      error: { code: 'invalid_credentials', message: 'Wrong username or password' },
    })
    expect(sessionCookieOf(res)).toBeUndefined()
  })
})

describe('POST /auth/register', () => {
  const register = (invite: string, username = 'Bob') =>
    send('POST', '/auth/register', { invite, username, password: PASSWORD })

  it('creates a friend, marks the invite used and signs them in', async () => {
    const admin = await seedUser('boss', 'admin')
    const invite = await seedInvite(admin.id)

    const res = await register(invite)

    expect(res.status).toBe(201)
    expect(await res.json()).toMatchObject({ username: 'Bob', role: 'friend' })
    expect(sessionCookieOf(res)).toBeTruthy()
    const row = await db()
      .select()
      .from(invites)
      .where(eq(invites.id, await sha256Hex(invite)))
      .get()
    expect(row?.usedAt).not.toBeNull()
  })

  it('refuses an invite that was already used', async () => {
    const admin = await seedUser('boss', 'admin')
    const invite = await seedInvite(admin.id)
    await register(invite)

    const res = await register(invite, 'Carol')

    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({
      error: {
        code: 'invite_invalid',
        message: 'This invite link is invalid, expired or already used',
      },
    })
  })

  it('refuses an expired invite and an unknown one', async () => {
    const admin = await seedUser('boss', 'admin')
    const expired = await seedInvite(admin.id, { expiresAt: Date.now() - 1 })

    expect((await register(expired)).status).toBe(400)
    expect((await register('no-such-invite')).status).toBe(400)
  })

  it('refuses a second account for one invite even when both pass the first check (race)', async () => {
    const admin = await seedUser('boss', 'admin')
    const invite = await seedInvite(admin.id)
    // Otra petición ya creó su cuenta con esta invite, pero aún no marcó used_at.
    await seedUser('racer', 'friend', await sha256Hex(invite))

    const res = await register(invite)

    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ error: { code: 'invite_invalid' } })
  })

  it('refuses a username already taken in any casing, leaving the invite unused', async () => {
    const admin = await seedUser('boss', 'admin')
    const invite = await seedInvite(admin.id)

    const res = await register(invite, 'BOSS')

    expect(res.status).toBe(409)
    expect(await res.json()).toMatchObject({ error: { code: 'username_taken' } })
    expect((await register(invite, 'Bob')).status).toBe(201)
  })

  it('lets an unexpected database error through as a 500', async () => {
    const admin = await seedUser('boss', 'admin')
    const invite = await seedInvite(admin.id)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(testEnv.DB, 'batch').mockRejectedValueOnce(new Error('D1 is down'))

    const res = await register(invite)

    expect(res.status).toBe(500)
    expect(log).toHaveBeenCalledOnce()
  })
})

describe('GET /me and POST /auth/logout', () => {
  it('returns the signed-in user', async () => {
    const { user, cookie } = await signedInUser('alice')

    const res = await send('GET', '/me', undefined, { Cookie: cookie })

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ id: user.id, username: 'alice', role: 'friend' })
  })

  it('answers 401 without a cookie, with an unknown token and with an expired session', async () => {
    const { user } = await signedInUser('alice')
    await db()
      .insert(sessions)
      .values({
        id: await sha256Hex('old'),
        userId: user.id,
        expiresAt: new Date(1),
        createdAt: new Date(0),
      })

    for (const headers of [{}, { Cookie: 'session=unknown' }, { Cookie: 'session=old' }]) {
      const res = await send('GET', '/me', undefined, headers)
      expect(res.status).toBe(401)
      expect(await res.json()).toEqual({
        error: { code: 'unauthenticated', message: 'Sign in first' },
      })
    }
  })

  it('logs out: the session is deleted and the cookie cleared', async () => {
    const { cookie } = await signedInUser('alice')

    const res = await send('POST', '/auth/logout', undefined, { Cookie: cookie })

    expect(res.status).toBe(204)
    expect(res.headers.get('set-cookie')).toContain('Max-Age=0')
    expect((await send('GET', '/me', undefined, { Cookie: cookie })).status).toBe(401)
  })

  it('logs out without a session too', async () => {
    const res = await send('POST', '/auth/logout')

    expect(res.status).toBe(204)
  })
})
