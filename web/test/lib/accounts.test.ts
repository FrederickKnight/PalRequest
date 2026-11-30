import { describe, expect, it } from 'vitest'
import {
  createInvite,
  getMe,
  getSetupNeeded,
  inviteLink,
  listInvites,
  login,
  logout,
  register,
  revokeInvite,
  setup,
} from '../../src/lib/accounts'
import { apiError, json, stubApi } from '../helpers/fetch'
import { friend } from '../helpers/session'

describe('getMe', () => {
  it('returns the signed-in user', async () => {
    stubApi({ 'GET /api/v1/me': () => json(friend) })

    await expect(getMe()).resolves.toEqual(friend)
  })

  it('returns null without a session', async () => {
    stubApi({ 'GET /api/v1/me': () => apiError(401, 'unauthenticated') })

    await expect(getMe()).resolves.toBeNull()
  })

  it('lets any other failure through', async () => {
    stubApi({ 'GET /api/v1/me': () => apiError(500, 'internal_error') })

    await expect(getMe()).rejects.toMatchObject({ status: 500 })
  })
})

describe('account calls', () => {
  it('reads whether setup is needed', async () => {
    stubApi({ 'GET /api/v1/setup': () => json({ needed: true }) })

    await expect(getSetupNeeded()).resolves.toBe(true)
  })

  it.each([
    ['setup', () => setup({ setupToken: 't', username: 'u', password: 'p' }), 'POST /api/v1/setup'],
    ['login', () => login({ username: 'u', password: 'p' }), 'POST /api/v1/auth/login'],
    [
      'register',
      () => register({ invite: 'i', username: 'u', password: 'p' }),
      'POST /api/v1/auth/register',
    ],
    ['logout', () => logout(), 'POST /api/v1/auth/logout'],
    ['listInvites', () => listInvites(), 'GET /api/v1/admin/invites'],
    ['createInvite', () => createInvite(), 'POST /api/v1/admin/invites'],
    ['revokeInvite', () => revokeInvite('abc'), 'DELETE /api/v1/admin/invites/abc'],
  ])('%s calls %s', async (_name, call, route) => {
    const fetchMock = stubApi({ [route]: () => json({ ok: true }) })

    await call()

    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('sends the form fields as the JSON body', async () => {
    const fetchMock = stubApi({ 'POST /api/v1/auth/login': () => json(friend) })

    await login({ username: 'alice', password: 'secret123' })

    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe('{"username":"alice","password":"secret123"}')
  })
})

describe('inviteLink', () => {
  it('builds the register link on the current origin, escaping the token', () => {
    expect(inviteLink('a+b')).toBe(`${window.location.origin}/register?invite=a%2Bb`)
  })
})
