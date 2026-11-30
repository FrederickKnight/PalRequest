import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app'
import { sha256Hex } from '../../src/lib/crypto'
import { INVITE_TTL_MS } from '../../src/services/invites'
import { testEnv } from '../env'
import { PASSWORD, resetAccounts, seedInvite, seedUser, signedInUser } from '../helpers/accounts'

const app = createApp()

const send = (method: string, path: string, cookie?: string) =>
  app.request(
    `/api/v1/admin/invites${path}`,
    { method, headers: cookie ? { Cookie: cookie } : {} },
    testEnv,
  )

beforeEach(async () => {
  await resetAccounts()
})

describe('access to /admin/invites', () => {
  it('answers 401 without a session and 403 for a friend', async () => {
    const friend = await signedInUser('alice')

    expect((await send('GET', '')).status).toBe(401)
    const res = await send('GET', '', friend.cookie)
    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({ error: { code: 'forbidden', message: 'Admins only' } })
  })
})

describe('POST /admin/invites', () => {
  it('returns a token that registers exactly one friend, valid for 7 days', async () => {
    const admin = await signedInUser('boss', 'admin')
    const before = Date.now()

    const res = await send('POST', '', admin.cookie)

    expect(res.status).toBe(201)
    const invite = await res.json<{ id: string; token: string; expiresAt: string }>()
    expect(invite.id).toBe(await sha256Hex(invite.token))
    expect(Date.parse(invite.expiresAt)).toBeGreaterThanOrEqual(before + INVITE_TTL_MS)

    const register = await app.request(
      '/api/v1/auth/register',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invite: invite.token, username: 'Bob', password: PASSWORD }),
      },
      testEnv,
    )
    expect(register.status).toBe(201)
  })
})

describe('GET /admin/invites', () => {
  it('lists every invite newest first with its status and who used it', async () => {
    const admin = await signedInUser('boss', 'admin')
    const now = Date.now()
    await seedInvite(admin.user.id, { createdAt: 1 })
    await seedInvite(admin.user.id, { createdAt: 2, expiresAt: now - 1 })
    const expiresAt = now + 60_000
    const used = await seedInvite(admin.user.id, { createdAt: 3, usedAt: 5, expiresAt })
    await seedUser('bob', 'friend', await sha256Hex(used))

    const res = await send('GET', '', admin.cookie)

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([
      {
        id: await sha256Hex(used),
        status: 'used',
        usedBy: 'bob',
        usedAt: new Date(5).toISOString(),
        expiresAt: new Date(expiresAt).toISOString(),
        createdAt: new Date(3).toISOString(),
      },
      expect.objectContaining({ status: 'expired', usedBy: null, usedAt: null }),
      expect.objectContaining({ status: 'pending', usedBy: null, usedAt: null }),
    ])
  })
})

describe('DELETE /admin/invites/:id', () => {
  it('revokes an unused invite so it can no longer be used', async () => {
    const admin = await signedInUser('boss', 'admin')
    const id = await sha256Hex(await seedInvite(admin.user.id))

    expect((await send('DELETE', `/${id}`, admin.cookie)).status).toBe(204)
    expect(await (await send('GET', '', admin.cookie)).json()).toEqual([])
  })

  it('answers 404 for an unknown invite and 409 for a used one', async () => {
    const admin = await signedInUser('boss', 'admin')
    const used = await sha256Hex(await seedInvite(admin.user.id, { usedAt: 5 }))

    const unknown = await send('DELETE', `/${'0'.repeat(64)}`, admin.cookie)
    expect(unknown.status).toBe(404)
    expect(await unknown.json()).toMatchObject({ error: { code: 'invite_not_found' } })

    const res = await send('DELETE', `/${used}`, admin.cookie)
    expect(res.status).toBe(409)
    expect(await res.json()).toMatchObject({ error: { code: 'invite_used' } })
  })

  it('validates the invite id', async () => {
    const admin = await signedInUser('boss', 'admin')

    expect((await send('DELETE', '/not-a-hash', admin.cookie)).status).toBe(400)
  })
})
