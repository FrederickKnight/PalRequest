import { Hono } from 'hono'
import { listPals, listPassives } from '../services/catalog'
import { requireUser, type UserEnv } from './middleware'

// El catálogo solo cambia con `make catalog`: el navegador puede reutilizarlo un rato.
const CACHE = 'private, max-age=300'

/** Router mounted at `/api/v1/catalog`: the Pals and passives a request can use. */
export const catalog = new Hono<UserEnv>()

catalog.use(requireUser)

catalog.get('/pals', async (c) => {
  c.header('Cache-Control', CACHE)
  return c.json(await listPals(c.var.db))
})

catalog.get('/passives', async (c) => {
  c.header('Cache-Control', CACHE)
  return c.json(await listPassives(c.var.db))
})
