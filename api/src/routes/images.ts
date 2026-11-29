import { Hono, type Context } from 'hono'
import type { AppEnv } from '../lib/env'
import { validate } from '../lib/validation'
import { elementImageParams, palImageParams } from '../schemas/images'
import { getElementImage, getPalImage, type CachedImage, type ImageDeps } from '../services/images'

const PLACEHOLDER_PATH = '/img/placeholder.svg'

// Las imágenes de palsphere no cambian para un mismo codename: el navegador no vuelve a pedirlas.
const CACHE_FOREVER = 'public, max-age=31536000, immutable'

const PLACEHOLDER_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">' +
  '<rect width="64" height="64" rx="12" fill="#d4d4d8"/>' +
  '<text x="32" y="42" font-family="sans-serif" font-size="28" text-anchor="middle" fill="#71717a">?</text>' +
  '</svg>'

function deps(c: Context<AppEnv>): ImageDeps {
  return {
    db: c.var.db,
    bucket: c.env.IMAGES,
    // Envuelto: llamar a fetch como método de otro objeto lanza "Illegal invocation" en workerd.
    fetcher: (input, init) => fetch(input, init),
  }
}

function serve(c: Context<AppEnv>, image: CachedImage): Response {
  if (!image) {
    // Sin caché: el próximo intento vuelve a pedir la imagen real.
    c.header('Cache-Control', 'no-store')
    return c.redirect(PLACEHOLDER_PATH, 302)
  }
  return c.body(image.body, 200, {
    'Content-Type': image.contentType,
    'Cache-Control': CACHE_FOREVER,
  })
}

/** Router mounted at `/img`: Pal portraits and element icons cached in R2, plus the placeholder. */
export const images = new Hono<AppEnv>()

images.get('/pals/:codename', validate('param', palImageParams), async (c) =>
  serve(c, await getPalImage(deps(c), c.req.valid('param').codename)),
)

images.get('/elements/:element', validate('param', elementImageParams), async (c) =>
  serve(c, await getElementImage(deps(c), c.req.valid('param').element)),
)

images.get('/placeholder.svg', (c) =>
  c.body(PLACEHOLDER_SVG, 200, {
    'Content-Type': 'image/svg+xml',
    'Cache-Control': 'public, max-age=86400',
  }),
)
