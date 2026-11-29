import { Hono } from 'hono'
import type { AppEnv } from './lib/env'
import { notFound, onError } from './lib/errors'
import { health } from './routes/health'
import { v1 } from './routes/v1'

/**
 * Builds the API. `configure` lets tests mount extra routers (e.g. a validation test router)
 * without shipping them.
 */
export function createApp(configure?: (app: Hono<AppEnv>) => void): Hono<AppEnv> {
  const app = new Hono<AppEnv>()
  app.get('/health', health)
  app.route('/api/v1', v1)
  configure?.(app)
  app.notFound(notFound)
  app.onError(onError)
  return app
}
