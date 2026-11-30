import { Hono } from 'hono'
import { nowMs } from '../lib/time'
import { validate } from '../lib/validation'
import { inviteParams } from '../schemas/accounts'
import { createInvite, listInvites, revokeInvite } from '../services/invites'
import { requireAdmin, requireUser, type UserEnv } from './middleware'

/** Router mounted at `/api/v1/admin/invites`: admins create, list and revoke invites. */
export const invites = new Hono<UserEnv>()

invites.use(requireUser, requireAdmin)

invites.post('/', async (c) => c.json(await createInvite(c.var.db, c.var.user.id, nowMs()), 201))

invites.get('/', async (c) => c.json(await listInvites(c.var.db, nowMs())))

invites.delete('/:id', validate('param', inviteParams), async (c) => {
  await revokeInvite(c.var.db, c.req.valid('param').id)
  return c.body(null, 204)
})
