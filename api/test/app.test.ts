import { HTTPException } from 'hono/http-exception'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app'
import { AppError } from '../src/lib/errors'
import { errorEnvelopeSchema } from '../src/schemas/errors'
import { testEnv } from './env'

const app = createApp((app) => {
  app.get('/throw/app-error', () => {
    throw new AppError(409, 'conflict', 'Already exists')
  })
  app.get('/throw/http-exception', () => {
    throw new HTTPException(415, { message: 'Unsupported media type' })
  })
  app.get('/throw/unknown', () => {
    throw new Error('secret database detail')
  })
})

const request = (path: string) => app.request(path, {}, testEnv)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('error handling', () => {
  it.each(['/nope', '/api/v1/nope'])('answers %s with a 404 envelope', async (path) => {
    const res = await request(path)

    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: { code: 'not_found', message: 'Not found' } })
  })

  it('serialises a thrown AppError with its status and code', async () => {
    const res = await request('/throw/app-error')

    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ error: { code: 'conflict', message: 'Already exists' } })
  })

  it('keeps the status and message of a Hono HTTPException', async () => {
    const res = await request('/throw/http-exception')

    expect(res.status).toBe(415)
    expect(await res.json()).toEqual({
      error: { code: 'http_error', message: 'Unsupported media type' },
    })
  })

  it('answers an unknown error with a generic 500 and only logs the real one', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})

    const res = await request('/throw/unknown')
    const body = await res.json()

    expect(res.status).toBe(500)
    expect(body).toEqual({ error: { code: 'internal_error', message: 'Internal server error' } })
    expect(JSON.stringify(body)).not.toContain('secret')
    expect(log).toHaveBeenCalledOnce()
  })

  it('always answers with a body matching the error envelope schema', async () => {
    for (const path of ['/nope', '/throw/app-error', '/throw/http-exception']) {
      const res = await request(path)
      expect(errorEnvelopeSchema.safeParse(await res.json()).success).toBe(true)
    }
  })
})
