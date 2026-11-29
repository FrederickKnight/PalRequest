import { Hono } from 'hono'
import type { AppEnv } from '../lib/env'
import { accounts } from './accounts'
import { invites } from './invites'

/** Router mounted at `/api/v1`; every API router is mounted here. */
export const v1 = new Hono<AppEnv>()

v1.route('/', accounts)
v1.route('/admin/invites', invites)
