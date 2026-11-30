import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../src/app'
import { newId } from '../../src/lib/ids'
import { requests } from '../../src/models'
import type { MyRequestsDto, RequestDto } from '../../src/schemas/requests'
import { testEnv } from '../env'
import { db, resetAccounts, signedInUser } from '../helpers/accounts'
import { DATA_VERSION, requestBodyFor, seedCatalog } from '../helpers/requests'

const app = createApp()

const send = (method: string, path: string, cookie: string, body?: unknown) =>
  app.request(
    `/api/v1${path}`,
    {
      method,
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    },
    testEnv,
  )

async function create(cookie: string, overrides: Record<string, unknown> = {}) {
  const res = await send('POST', '/requests', cookie, requestBodyFor(overrides))
  return { res, request: res.status === 201 ? await res.json<RequestDto>() : null }
}

const setStatus = (id: string, status: string) =>
  db()
    .update(requests)
    .set({ status: status as RequestDto['status'] })
    .where(eq(requests.id, id))

beforeEach(async () => {
  await resetAccounts()
  await seedCatalog()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('catalog', () => {
  it('lists the active Pals and passives by name, cacheable for a while', async () => {
    const { cookie } = await signedInUser('alice')

    const palsRes = await send('GET', '/catalog/pals', cookie)
    const passivesRes = await send('GET', '/catalog/passives', cookie)

    expect(palsRes.headers.get('cache-control')).toBe('private, max-age=300')
    expect(await palsRes.json()).toEqual([
      { codename: 'cattiva', name: 'Cattiva', paldeckNo: '1', element1: 'normal', element2: null },
      { codename: 'lamball', name: 'Lamball', paldeckNo: '1', element1: 'normal', element2: null },
    ])
    expect(passivesRes.headers.get('cache-control')).toBe('private, max-age=300')
    const names = (await passivesRes.json<{ name: string }[]>()).map((p) => p.name)
    expect(names).toEqual(['Legend', 'Lucky', 'Nimble', 'Runner', 'Swift'])
  })

  it('needs a session', async () => {
    expect((await send('GET', '/catalog/pals', '')).status).toBe(401)
  })
})

describe('POST /requests', () => {
  it('creates a pending request with the passives in the order picked', async () => {
    const { user, cookie } = await signedInUser('alice')

    const { res, request } = await create(cookie, { passiveIds: ['Swift', 'Legend'] })

    expect(res.status).toBe(201)
    expect(request).toMatchObject({
      status: 'pending',
      gender: 'female',
      note: 'For the base',
      pal: { codename: 'lamball', name: 'Lamball' },
      user: { id: user.id, username: 'alice' },
    })
    expect(request?.passives.map((p) => p.id)).toEqual(['Swift', 'Legend'])
    const row = await db().select().from(requests).get()
    expect(row?.dataVersion).toBe(DATA_VERSION)
  })

  it('accepts a request with no passives and trims the note', async () => {
    const { cookie } = await signedInUser('alice')

    const { request } = await create(cookie, { passiveIds: [], note: '  any  ' })

    expect(request).toMatchObject({ passives: [], note: 'any' })
  })

  it.each([
    ['more than 4 passives', { passiveIds: ['Legend', 'Swift', 'Nimble', 'Runner', 'Lucky'] }],
    ['a repeated passive', { passiveIds: ['Legend', 'Legend'] }],
    ['an unknown gender', { gender: 'robot' }],
    ['a note over 500 characters', { note: 'x'.repeat(501) }],
  ])('refuses %s', async (_case, overrides) => {
    const { cookie } = await signedInUser('alice')

    const { res } = await create(cookie, overrides)

    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ error: { code: 'validation_failed' } })
  })

  it.each([
    ['an unknown Pal', { palCodename: 'missingno' }, 'pal_not_found'],
    ['an inactive Pal', { palCodename: 'gone' }, 'pal_not_found'],
    ['an unknown passive', { passiveIds: ['Nope'] }, 'passive_not_found'],
    ['an inactive passive', { passiveIds: ['Legend', 'Old'] }, 'passive_not_found'],
  ])('refuses %s', async (_case, overrides, code) => {
    const { cookie } = await signedInUser('alice')

    const { res } = await create(cookie, overrides)

    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ error: { code } })
  })

  it('refuses a sixth unfinished request, but finished ones do not count', async () => {
    const { cookie } = await signedInUser('alice')
    const made: RequestDto[] = []
    for (let i = 0; i < 5; i++) {
      made.push((await create(cookie)).request as RequestDto)
    }

    const { res } = await create(cookie)
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({
      error: { code: 'active_limit_reached', message: 'You already have 5 unfinished requests' },
    })

    await setStatus((made[0] as RequestDto).id, 'completed')
    await setStatus((made[1] as RequestDto).id, 'cancelled')
    expect((await create(cookie)).res.status).toBe(201)
  })

  it('turns a limit trigger rejection (a race) into the same 409', async () => {
    const { cookie } = await signedInUser('alice')
    vi.spyOn(testEnv.DB, 'batch').mockRejectedValueOnce(
      new Error('D1_ERROR: active_limit_reached: SQLITE_CONSTRAINT'),
    )

    const { res } = await create(cookie)

    expect(res.status).toBe(409)
    expect(await res.json()).toMatchObject({ error: { code: 'active_limit_reached' } })
  })

  it('lets any other database error through as a 500', async () => {
    const { cookie } = await signedInUser('alice')
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(testEnv.DB, 'batch').mockRejectedValueOnce(new Error('D1 is down'))

    expect((await create(cookie)).res.status).toBe(500)
    expect(log).toHaveBeenCalledOnce()
  })

  it('fails loudly when the catalog has no data_version', async () => {
    await resetAccounts()
    await seedCatalog({ withVersion: false })
    const { cookie } = await signedInUser('alice')
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})

    expect((await create(cookie)).res.status).toBe(500)
    expect(log).toHaveBeenCalledOnce()
  })
})

describe('active limit triggers', () => {
  async function insertRequest(userId: string, status: string) {
    await testEnv.DB.prepare(
      `INSERT INTO requests (id, user_id, pal_codename, gender, note, status, data_version, created_at, updated_at)
       VALUES (?, ?, 'lamball', 'any', '', ?, 'v', 0, 0)`,
    )
      .bind(newId(), userId, status)
      .run()
  }

  it('reject a sixth active row on insert, whatever the service does', async () => {
    const { user } = await signedInUser('alice')
    for (let i = 0; i < 5; i++) {
      await insertRequest(user.id, i % 2 ? 'pending' : 'in_progress')
    }
    await insertRequest(user.id, 'completed')

    await expect(insertRequest(user.id, 'pending')).rejects.toThrow('active_limit_reached')
  })

  it('reject reactivating a finished row when the user is at the limit', async () => {
    const { user } = await signedInUser('alice')
    for (let i = 0; i < 5; i++) {
      await insertRequest(user.id, 'pending')
    }
    await insertRequest(user.id, 'completed')

    await expect(
      testEnv.DB.prepare("UPDATE requests SET status = 'pending' WHERE status = 'completed'").run(),
    ).rejects.toThrow('active_limit_reached')
    // Cambiar entre estados activos no suma: se permite.
    await testEnv.DB.prepare(
      "UPDATE requests SET status = 'in_progress' WHERE status = 'pending'",
    ).run()
  })
})

describe('GET /requests/mine', () => {
  it('lists only my requests, newest first, with how many count against the limit', async () => {
    const alice = await signedInUser('alice')
    const bob = await signedInUser('bob')
    const first = (await create(alice.cookie)).request as RequestDto
    await create(bob.cookie)
    const second = (await create(alice.cookie, { palCodename: 'cattiva' })).request as RequestDto
    await setStatus(first.id, 'completed')

    const res = await send('GET', '/requests/mine', alice.cookie)

    expect(res.status).toBe(200)
    const mine = await res.json<MyRequestsDto>()
    expect(mine.requests.map((r) => r.id)).toEqual([second.id, first.id])
    expect(mine).toMatchObject({ active: 1, limit: 5 })
  })

  it('returns an empty list for a new user', async () => {
    const { cookie } = await signedInUser('alice')

    expect(await (await send('GET', '/requests/mine', cookie)).json()).toEqual({
      requests: [],
      active: 0,
      limit: 5,
    })
  })
})

describe('PUT /requests/:id', () => {
  it('replaces the Pal, passives, gender and note of a pending request', async () => {
    const { cookie } = await signedInUser('alice')
    const { request } = await create(cookie)

    const res = await send(
      'PUT',
      `/requests/${request?.id}`,
      cookie,
      requestBodyFor({ palCodename: 'cattiva', passiveIds: ['Lucky'], gender: 'any', note: 'x' }),
    )

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({
      pal: { codename: 'cattiva' },
      passives: [{ id: 'Lucky' }],
      gender: 'any',
      note: 'x',
      status: 'pending',
    })
  })

  it('can drop every passive', async () => {
    const { cookie } = await signedInUser('alice')
    const { request } = await create(cookie)

    const res = await send(
      'PUT',
      `/requests/${request?.id}`,
      cookie,
      requestBodyFor({ passiveIds: [] }),
    )

    expect(await res.json()).toMatchObject({ passives: [] })
  })

  it('refuses once the admin started it', async () => {
    const { cookie } = await signedInUser('alice')
    const { request } = await create(cookie)
    await setStatus(request?.id ?? '', 'in_progress')

    const res = await send('PUT', `/requests/${request?.id}`, cookie, requestBodyFor())

    expect(res.status).toBe(409)
    expect(await res.json()).toMatchObject({ error: { code: 'request_not_editable' } })
  })

  it('answers 404 for a request of someone else and for an unknown one', async () => {
    const alice = await signedInUser('alice')
    const bob = await signedInUser('bob')
    const { request } = await create(alice.cookie)

    expect(
      (await send('PUT', `/requests/${request?.id}`, bob.cookie, requestBodyFor())).status,
    ).toBe(404)
    expect((await send('PUT', `/requests/${newId()}`, bob.cookie, requestBodyFor())).status).toBe(
      404,
    )
  })

  it('validates the catalog entries and the id', async () => {
    const { cookie } = await signedInUser('alice')
    const { request } = await create(cookie)

    const res = await send(
      'PUT',
      `/requests/${request?.id}`,
      cookie,
      requestBodyFor({ passiveIds: ['Old'] }),
    )
    expect(await res.json()).toMatchObject({ error: { code: 'passive_not_found' } })
    expect((await send('PUT', '/requests/not-a-uuid', cookie, requestBodyFor())).status).toBe(400)
  })
})

describe('POST /requests/:id/cancel', () => {
  it('cancels an own unfinished request, which then stops counting', async () => {
    const { cookie } = await signedInUser('alice')
    const { request } = await create(cookie)

    const res = await send('POST', `/requests/${request?.id}/cancel`, cookie)

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ status: 'cancelled' })
    expect(await (await send('GET', '/requests/mine', cookie)).json()).toMatchObject({ active: 0 })
  })

  it('refuses a finished request and answers 404 for someone else', async () => {
    const alice = await signedInUser('alice')
    const bob = await signedInUser('bob')
    const { request } = await create(alice.cookie)
    await setStatus(request?.id ?? '', 'completed')

    const res = await send('POST', `/requests/${request?.id}/cancel`, alice.cookie)
    expect(res.status).toBe(409)
    expect(await res.json()).toMatchObject({ error: { code: 'request_not_cancellable' } })
    expect((await send('POST', `/requests/${request?.id}/cancel`, bob.cookie)).status).toBe(404)
  })
})

describe('admin queue', () => {
  it('is for admins only', async () => {
    const { cookie } = await signedInUser('alice')

    expect((await send('GET', '/admin/requests', cookie)).status).toBe(403)
  })

  it('lists every request, filterable by status and by user', async () => {
    const admin = await signedInUser('boss', 'admin')
    const alice = await signedInUser('alice')
    const bob = await signedInUser('bob')
    const a = (await create(alice.cookie)).request as RequestDto
    const b = (await create(bob.cookie)).request as RequestDto
    await setStatus(a.id, 'in_progress')

    const all = await (await send('GET', '/admin/requests', admin.cookie)).json<RequestDto[]>()
    const started = await (
      await send('GET', '/admin/requests?status=in_progress', admin.cookie)
    ).json<RequestDto[]>()
    const ofBob = await (
      await send('GET', `/admin/requests?userId=${bob.user.id}`, admin.cookie)
    ).json<RequestDto[]>()

    expect(all.map((r) => r.id)).toEqual([b.id, a.id])
    expect(started.map((r) => r.id)).toEqual([a.id])
    expect(ofBob.map((r) => r.id)).toEqual([b.id])
    expect((await send('GET', '/admin/requests?status=nope', admin.cookie)).status).toBe(400)
  })

  it('moves a request with one call: start, then complete', async () => {
    const admin = await signedInUser('boss', 'admin')
    const alice = await signedInUser('alice')
    const { request } = await create(alice.cookie)
    const move = (status: string) =>
      send('POST', `/admin/requests/${request?.id}/status`, admin.cookie, { status })

    const started = await move('in_progress')
    expect(started.status).toBe(200)
    expect(await started.json()).toMatchObject({ status: 'in_progress' })
    expect(await (await move('completed')).json()).toMatchObject({ status: 'completed' })
    // Reabrirla cuando el usuario está por debajo del límite se permite.
    expect(await (await move('pending')).json()).toMatchObject({ status: 'pending' })
  })

  it('refuses to reactivate a finished request of a user at the limit', async () => {
    const admin = await signedInUser('boss', 'admin')
    const alice = await signedInUser('alice')
    const done = (await create(alice.cookie)).request as RequestDto
    await setStatus(done.id, 'completed')
    for (let i = 0; i < 5; i++) {
      await create(alice.cookie)
    }

    const res = await send('POST', `/admin/requests/${done.id}/status`, admin.cookie, {
      status: 'pending',
    })

    expect(res.status).toBe(409)
    expect(await res.json()).toMatchObject({ error: { code: 'active_limit_reached' } })
  })

  it('answers 404 for an unknown request and 400 for an unknown status', async () => {
    const admin = await signedInUser('boss', 'admin')

    const unknown = await send('POST', `/admin/requests/${newId()}/status`, admin.cookie, {
      status: 'completed',
    })
    expect(unknown.status).toBe(404)
    expect(
      (await send('POST', `/admin/requests/${newId()}/status`, admin.cookie, { status: 'ready' }))
        .status,
    ).toBe(400)
  })
})
