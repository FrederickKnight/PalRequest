import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createDb } from '../../src/db/client'
import { getElementImage, getPalImage, type ImageDeps } from '../../src/services/images'
import { testEnv } from '../env'
import { bytesOf, imageResponse, resetStorage } from '../helpers/storage'

const WEBP = [0x52, 0x49, 0x46, 0x46, 1, 2, 3]
const PNG = [0x89, 0x50, 0x4e, 0x47, 4, 5, 6]
const userAgent = { 'User-Agent': expect.stringContaining('PalRequest') as string }

function deps(fetcher: typeof fetch): ImageDeps {
  return { db: createDb(testEnv.DB), bucket: testEnv.IMAGES, fetcher }
}

const storedKeys = async () => (await testEnv.IMAGES.list()).objects.map((object) => object.key)

beforeEach(async () => {
  await resetStorage('sakurasaurus')
})

describe('getPalImage()', () => {
  it('downloads a missing portrait once, stores it in R2 and serves it', async () => {
    const fetcher = vi.fn<typeof fetch>(() => Promise.resolve(imageResponse(WEBP, 'image/webp')))

    const first = await getPalImage(deps(fetcher), 'sakurasaurus')
    const second = await getPalImage(deps(fetcher), 'sakurasaurus')

    expect(first?.contentType).toBe('image/webp')
    expect(await bytesOf(first!.body)).toEqual(WEBP)
    expect(await bytesOf(second!.body)).toEqual(WEBP)
    expect(fetcher).toHaveBeenCalledOnce()
    expect(fetcher).toHaveBeenCalledWith('https://palsphere.app/assets/pals-lg/sakurasaurus.webp', {
      headers: userAgent,
    })
    const stored = await testEnv.IMAGES.get('pals/sakurasaurus.webp')
    expect(stored?.httpMetadata?.contentType).toBe('image/webp')
    expect(await bytesOf(await stored!.arrayBuffer())).toEqual(WEBP)
  })

  it('rejects a codename the catalog does not know, without downloading', async () => {
    const fetcher = vi.fn<typeof fetch>()

    await expect(getPalImage(deps(fetcher), 'missingno')).rejects.toMatchObject({
      status: 404,
      code: 'pal_not_found',
    })
    expect(fetcher).not.toHaveBeenCalled()
  })

  const html = { 'content-type': 'text/html' }
  const notFoundPage = () => Promise.resolve(new Response('<html>', { status: 404, headers: html }))

  it.each([
    ['an error status', notFoundPage],
    ['a body that is not the image', () => Promise.resolve(imageResponse([1], 'text/html'))],
    ['a network error', () => Promise.reject(new Error('offline'))],
  ])('returns null and stores nothing when palsphere answers %s', async (_, answer) => {
    const result = await getPalImage(deps(vi.fn<typeof fetch>(answer)), 'sakurasaurus')

    expect(result).toBeNull()
    expect(await storedKeys()).toEqual([])
  })
})

describe('getElementImage()', () => {
  it('downloads the element icon and stores it under elements/', async () => {
    const fetcher = vi.fn<typeof fetch>(() => Promise.resolve(imageResponse(PNG, 'image/png')))

    const icon = await getElementImage(deps(fetcher), 'leaf')

    expect(icon?.contentType).toBe('image/png')
    expect(await bytesOf(icon!.body)).toEqual(PNG)
    expect(fetcher).toHaveBeenCalledWith('https://palsphere.app/assets/elements/leaf.png', {
      headers: userAgent,
    })
    expect(await storedKeys()).toEqual(['elements/leaf.png'])
  })
})
