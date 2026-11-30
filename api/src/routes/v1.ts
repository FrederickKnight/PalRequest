import { Hono } from 'hono'
import type { AppEnv } from '../lib/env'
import { accounts } from './accounts'
import { catalog } from './catalog'
import { invites } from './invites'
import { adminRequestsRouter, requestsRouter } from './requests'

/** Router mounted at `/api/v1`; every API router is mounted here. */
export const v1 = new Hono<AppEnv>()

v1.route('/', accounts)
v1.route('/catalog', catalog)
v1.route('/requests', requestsRouter)
v1.route('/admin/invites', invites)
v1.route('/admin/requests', adminRequestsRouter)
