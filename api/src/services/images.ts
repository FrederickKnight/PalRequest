import { eq } from 'drizzle-orm'
import type { Db } from '../db/client'
import { AppError } from '../lib/errors'
import { pals } from '../models'
import type { Element } from '../schemas/images'

const PALSPHERE_ASSETS = 'https://palsphere.app/assets'
// Identificable pero genérico: no lleva datos personales del autor.
const USER_AGENT = 'PalRequest/0.1 (private fan site; image cache)'

/** What the image cache needs: the catalog, the R2 bucket and a way to reach palsphere. */
export type ImageDeps = { db: Db; bucket: R2Bucket; fetcher: typeof fetch }

/** An image to serve, or `null` when palsphere could not provide it (serve a placeholder). */
export type CachedImage = { body: ReadableStream | ArrayBuffer; contentType: string } | null

type Source = { key: string; url: string; contentType: string }

/**
 * Serves `source` from R2, downloading it from palsphere once on a miss. A failed download stores
 * nothing, so the next request tries again.
 */
async function cached({ bucket, fetcher }: ImageDeps, source: Source): Promise<CachedImage> {
  const hit = await bucket.get(source.key)
  if (hit) {
    return { body: hit.body, contentType: source.contentType }
  }
  let res: Response
  try {
    res = await fetcher(source.url, { headers: { 'User-Agent': USER_AGENT } })
  } catch {
    return null
  }
  // palsphere responde 404 con una página HTML: solo se guarda lo que de verdad es la imagen.
  if (!res.ok || res.headers.get('content-type') !== source.contentType) {
    return null
  }
  const body = await res.arrayBuffer()
  await bucket.put(source.key, body, { httpMetadata: { contentType: source.contentType } })
  return { body, contentType: source.contentType }
}

/**
 * Portrait of a catalog Pal (active or not, so old requests keep their image). Throws
 * `AppError(404)` for a codename the catalog does not know, so nobody can fill the bucket with
 * arbitrary downloads.
 */
export async function getPalImage(deps: ImageDeps, codename: string): Promise<CachedImage> {
  const pal = await deps.db
    .select({ codename: pals.codename })
    .from(pals)
    .where(eq(pals.codename, codename))
    .get()
  if (!pal) {
    throw new AppError(404, 'pal_not_found', 'Unknown pal')
  }
  return cached(deps, {
    key: `pals/${codename}.webp`,
    url: `${PALSPHERE_ASSETS}/pals-lg/${codename}.webp`,
    contentType: 'image/webp',
  })
}

/** Icon of one of the catalog elements. */
export function getElementImage(deps: ImageDeps, element: Element): Promise<CachedImage> {
  return cached(deps, {
    key: `elements/${element}.png`,
    url: `${PALSPHERE_ASSETS}/elements/${element}.png`,
    contentType: 'image/png',
  })
}
