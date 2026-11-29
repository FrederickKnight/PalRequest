import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { createApp } from '../../src/app'
import { validate } from '../../src/lib/validation'
import { testEnv } from '../env'

// Router solo de test: la validación se prueba a través de la app real, con su onError.
const app = createApp((app) => {
  app.post('/test/items', validate('json', z.object({ key: z.string(), size: z.number() })), (c) =>
    c.json(c.req.valid('json')),
  )
  app.get('/test/items', validate('query', z.object({ limit: z.coerce.number().int() })), (c) =>
    c.json(c.req.valid('query')),
  )
  app.get('/test/items/:id', validate('param', z.object({ id: z.uuid() })), (c) =>
    c.json(c.req.valid('param')),
  )
})

const post = (body: string) =>
  app.request(
    '/test/items',
    { method: 'POST', body, headers: { 'Content-Type': 'application/json' } },
    testEnv,
  )
const get = (path: string) => app.request(path, {}, testEnv)

describe('validate()', () => {
  it('passes valid json, query and param through', async () => {
    expect(await (await post('{"key":"a","size":1}')).json()).toEqual({ key: 'a', size: 1 })
    expect(await (await get('/test/items?limit=5')).json()).toEqual({ limit: 5 })

    const id = '0192f1c4-5e6a-7b8c-9d0e-1f2a3b4c5d6e'
    expect(await (await get(`/test/items/${id}`)).json()).toEqual({ id })
  })

  it('answers 400 with every invalid body field', async () => {
    const res = await post('{"size":"big"}')

    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({
      error: {
        code: 'validation_failed',
        message: 'Invalid request',
        details: [
          { path: 'body.key', message: expect.any(String) as string },
          { path: 'body.size', message: expect.any(String) as string },
        ],
      },
    })
  })

  it.each([
    ['query', '/test/items?limit=many', 'query.limit'],
    ['param', '/test/items/not-a-uuid', 'param.id'],
  ])('answers 400 with the invalid %s field', async (_, path, field) => {
    const res = await get(path)
    const body = await res.json<{ error: { details: { path: string }[] } }>()

    expect(res.status).toBe(400)
    expect(body.error.details.map((detail) => detail.path)).toEqual([field])
  })

  it('answers 400 to a malformed JSON body', async () => {
    const res = await post('{not json')

    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ error: { code: 'http_error' } })
  })
})
