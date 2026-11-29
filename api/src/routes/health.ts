import type { Handler } from 'hono'
import { deployEnv, type AppEnv } from '../lib/env'

/** Length of the short commit SHA exposed as `version`. */
const SHORT_VERSION_LENGTH = 8

/** `GET /health`: liveness plus the deployed version (short SHA) and target. */
export const health: Handler<AppEnv> = (c) =>
  c.json({
    status: 'ok',
    version: c.env.VERSION.slice(0, SHORT_VERSION_LENGTH),
    deployEnv: deployEnv(c.env),
  })
