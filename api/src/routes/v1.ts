import { Hono } from 'hono'
import type { AppEnv } from '../lib/env'

/** Router mounted at `/api/v1`; every API router is mounted here. */
export const v1 = new Hono<AppEnv>()
