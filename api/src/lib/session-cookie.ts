import type { Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'

/** Name of the cookie that carries the session token. */
export const SESSION_COOKIE = 'session'

/** How long a session lasts after signing in. */
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000

// Secure también en local: los navegadores aceptan cookies Secure en http://localhost.
const options = { path: '/', httpOnly: true, secure: true, sameSite: 'Lax' } as const

/** Sends the session token to the browser. */
export function setSessionCookie(c: Context, token: string): void {
  setCookie(c, SESSION_COOKIE, token, { ...options, maxAge: SESSION_TTL_MS / 1000 })
}

/** Session token the browser sent, if any. */
export function readSessionCookie(c: Context): string | undefined {
  return getCookie(c, SESSION_COOKIE)
}

/** Tells the browser to forget the session token. */
export function clearSessionCookie(c: Context): void {
  deleteCookie(c, SESSION_COOKIE, options)
}
