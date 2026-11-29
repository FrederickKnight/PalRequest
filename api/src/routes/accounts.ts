import { Hono, type Context } from 'hono'
import type { AppEnv } from '../lib/env'
import { clearSessionCookie, readSessionCookie, setSessionCookie } from '../lib/session-cookie'
import { nowMs } from '../lib/time'
import { validate } from '../lib/validation'
import { loginBody, registerBody, setupBody } from '../schemas/accounts'
import {
  isSetupNeeded,
  login,
  register,
  setupAdmin,
  type AccountDeps,
  type SignedIn,
} from '../services/accounts'
import { deleteSession } from '../services/sessions'
import { requireUser } from './middleware'

const deps = (c: Context<AppEnv>): AccountDeps => ({ db: c.var.db, now: nowMs() })

function signedIn(c: Context<AppEnv>, { user, token }: SignedIn, status: 200 | 201) {
  setSessionCookie(c, token)
  return c.json(user, status)
}

/** Router mounted at `/api/v1`: first-admin setup, sign-in, sign-up through an invite, `me`. */
export const accounts = new Hono<AppEnv>()

accounts.get('/setup', async (c) => c.json({ needed: await isSetupNeeded(c.var.db) }))

accounts.post('/setup', validate('json', setupBody), async (c) =>
  signedIn(c, await setupAdmin(deps(c), c.env.SETUP_TOKEN, c.req.valid('json')), 201),
)

accounts.post('/auth/login', validate('json', loginBody), async (c) =>
  signedIn(c, await login(deps(c), c.req.valid('json')), 200),
)

accounts.post('/auth/register', validate('json', registerBody), async (c) =>
  signedIn(c, await register(deps(c), c.req.valid('json')), 201),
)

accounts.post('/auth/logout', async (c) => {
  const token = readSessionCookie(c)
  if (token) {
    await deleteSession(c.var.db, token)
  }
  clearSessionCookie(c)
  return c.body(null, 204)
})

accounts.get('/me', requireUser, (c) => c.json(c.var.user))
