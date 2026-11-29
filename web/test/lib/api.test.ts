import { describe, expect, it } from 'vitest'
import { ApiError, apiFetch, errorText, getHealth, sendJson } from '../../src/lib/api'
import { healthBody, stubFetchJson, stubFetchText } from '../helpers/fetch'

describe('apiFetch', () => {
  it('returns the JSON body of a 2xx answer and forwards the request init', async () => {
    const fetchMock = stubFetchJson({ hello: 'world' })
    const init = { method: 'POST' }

    await expect(apiFetch('/api/v1/thing', init)).resolves.toEqual({ hello: 'world' })
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/thing', init)
  })

  it('returns undefined for a 204', async () => {
    stubFetchText(null, 204)

    await expect(apiFetch('/api/v1/thing')).resolves.toBeUndefined()
  })

  it('throws an ApiError with the code, message and details of the error envelope', async () => {
    const details = [{ path: 'body.username', message: 'Too short' }]
    stubFetchJson(
      { error: { code: 'validation_failed', message: 'Invalid request', details } },
      400,
    )

    const error = await apiFetch('/api/v1/thing').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 400, code: 'validation_failed', details })
  })

  it('falls back to a generic code and message when the body is not JSON', async () => {
    stubFetchText('Bad gateway', 502)

    await expect(apiFetch('/api/v1/thing')).rejects.toMatchObject({
      name: 'ApiError',
      status: 502,
      code: 'http_error',
      message: 'Request failed with status 502',
      details: [],
    })
  })

  it('falls back to a generic code and message when the JSON is not an envelope', async () => {
    stubFetchJson({ detail: 'nope' }, 500)

    await expect(apiFetch('/api/v1/thing')).rejects.toMatchObject({
      status: 500,
      code: 'http_error',
      message: 'Request failed with status 500',
    })
  })
})

describe('sendJson', () => {
  it('posts a JSON body by default', async () => {
    const fetchMock = stubFetchJson({ ok: true })

    await sendJson('/api/v1/thing', { a: 1 })

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/thing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"a":1}',
    })
  })

  it('sends no body when there is none, with the given method', async () => {
    const fetchMock = stubFetchText(null, 204)

    await sendJson('/api/v1/thing', undefined, 'DELETE')

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/thing', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
    })
  })
})

describe('errorText', () => {
  it('lists the invalid fields of a validation error without the body prefix', () => {
    const err = new ApiError(400, 'validation_failed', 'Invalid request', [
      { path: 'body.username', message: 'Too short' },
      { path: 'query.limit', message: 'Not a number' },
    ])

    expect(errorText(err)).toBe('username: Too short. query.limit: Not a number')
  })

  it('uses the API message otherwise', () => {
    expect(errorText(new ApiError(401, 'invalid_credentials', 'Wrong username or password'))).toBe(
      'Wrong username or password',
    )
  })

  it('says the server could not be reached for anything that is not an ApiError', () => {
    expect(errorText(new TypeError('Failed to fetch'))).toBe('Could not reach the server')
  })
})

describe('getHealth', () => {
  it('reads GET /health', async () => {
    const fetchMock = stubFetchJson(healthBody)

    await expect(getHealth()).resolves.toEqual(healthBody)
    expect(fetchMock).toHaveBeenCalledWith('/health', undefined)
  })
})
