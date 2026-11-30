import { createMiddleware } from 'hono/factory'
import type { AppEnv } from '../lib/env'
import { AppError } from '../lib/errors'
import { readSessionCookie } from '../lib/session-cookie'
import { nowMs } from '../lib/time'
import type { UserDto } from '../schemas/accounts'
import { getSessionUser } from '../services/sessions'

/** Hono environment of a route behind `requireUser`: the signed-in user is in `c.var.user`. */
export type UserEnv = AppEnv & { Variables: { user: UserDto } }

/** Lets the request through only with a valid session cookie (401 `unauthenticated` otherwise). */
export const requireUser = createMiddleware<UserEnv>(async (c, next) => {
  const token = readSessionCookie(c)
  const user = token ? await getSessionUser(c.var.db, token, nowMs()) : null
  if (!user) {
    throw new AppError(401, 'unauthenticated', 'Sign in first')
  }
  c.set('user', user)
  await next()
})

/** After `requireUser`: lets the request through only for an admin (403 `forbidden` otherwise). */
export const requireAdmin = createMiddleware<UserEnv>(async (c, next) => {
  if (c.var.user.role !== 'admin') {
    throw new AppError(403, 'forbidden', 'Admins only')
  }
  await next()
})
