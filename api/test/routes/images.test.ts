import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../src/app'
import { testEnv } from '../env'
import { bytesOf, imageResponse, resetStorage } from '../helpers/storage'

const WEBP = [0x52, 0x49, 0x46, 0x46, 1, 2, 3]
const PNG = [0x89, 0x50, 0x4e, 0x47, 4, 5, 6]

const app = createApp()
const get = (path: string) => app.request(path, {}, testEnv)

beforeEach(async () => {
  await resetStorage('sakurasaurus')
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('GET /img/pals/:codename', () => {
  it('serves the portrait with a long browser cache', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(imageResponse(WEBP, 'image/webp')),
    )

    const res = await get('/img/pals/sakurasaurus')

    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/webp')
    expect(res.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
    expect(await bytesOf(res)).toEqual(WEBP)
  })

  it('redirects to the placeholder, uncached, when palsphere fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'))

    const res = await get('/img/pals/sakurasaurus')

    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('/img/placeholder.svg')
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  it('answers 404 for a Pal the catalog does not know', async () => {
    const res = await get('/img/pals/missingno')

    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: { code: 'pal_not_found', message: 'Unknown pal' } })
  })
})

describe('GET /img/elements/:element', () => {
  it('serves the element icon', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(imageResponse(PNG, 'image/png')),
    )

    const res = await get('/img/elements/leaf')

    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/png')
    expect(await bytesOf(res)).toEqual(PNG)
  })
})

describe('image parameters', () => {
  it.each(['/img/pals/SakuraSaurus', '/img/pals/sakura-saurus', '/img/elements/grass'])(
    'answers 400 to %s',
    async (path) => {
      const res = await get(path)

      expect(res.status).toBe(400)
      expect(await res.json()).toMatchObject({ error: { code: 'validation_failed' } })
    },
  )
})

describe('GET /img/placeholder.svg', () => {
  it('serves an SVG placeholder cached for a day', async () => {
    const res = await get('/img/placeholder.svg')

    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/svg+xml')
    expect(res.headers.get('cache-control')).toBe('public, max-age=86400')
    expect(await res.text()).toContain('<svg')
  })
})
