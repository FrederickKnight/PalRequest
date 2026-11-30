import { Hono, type Context } from 'hono'
import { nowMs } from '../lib/time'
import { validate } from '../lib/validation'
import { adminRequestsQuery, requestBody, requestParams, statusBody } from '../schemas/requests'
import {
  cancelRequest,
  createRequest,
  listAllRequests,
  listMyRequests,
  setRequestStatus,
  updateRequest,
  type RequestDeps,
} from '../services/requests'
import { requireAdmin, requireUser, type UserEnv } from './middleware'

const deps = (c: Context<UserEnv>): RequestDeps => ({ db: c.var.db, now: nowMs() })

/** Router mounted at `/api/v1/requests`: a friend's own requests. */
export const requestsRouter = new Hono<UserEnv>()

requestsRouter.use(requireUser)

requestsRouter.post('/', validate('json', requestBody), async (c) =>
  c.json(await createRequest(deps(c), c.var.user, c.req.valid('json')), 201),
)

requestsRouter.get('/mine', async (c) => c.json(await listMyRequests(c.var.db, c.var.user)))

requestsRouter.put(
  '/:id',
  validate('param', requestParams),
  validate('json', requestBody),
  async (c) =>
    c.json(await updateRequest(deps(c), c.var.user, c.req.valid('param').id, c.req.valid('json'))),
)

requestsRouter.post('/:id/cancel', validate('param', requestParams), async (c) =>
  c.json(await cancelRequest(deps(c), c.var.user, c.req.valid('param').id)),
)

/** Router mounted at `/api/v1/admin/requests`: the admin queue. */
export const adminRequestsRouter = new Hono<UserEnv>()

adminRequestsRouter.use(requireUser, requireAdmin)

adminRequestsRouter.get('/', validate('query', adminRequestsQuery), async (c) =>
  c.json(await listAllRequests(c.var.db, c.req.valid('query'))),
)

adminRequestsRouter.post(
  '/:id/status',
  validate('param', requestParams),
  validate('json', statusBody),
  async (c) =>
    c.json(await setRequestStatus(deps(c), c.req.valid('param').id, c.req.valid('json').status)),
)
