import { vi } from 'vitest'

/** A JSON response with the given status. */
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** An error response with the API's envelope. */
export const apiError = (status: number, code: string, message = code) =>
  json({ error: { code, message } }, status)

/** Replaces the global `fetch` with a mock that answers `body` as JSON with the given status. */
export function stubFetchJson(body: unknown, status = 200) {
  const fetchMock = vi.fn(() => Promise.resolve(json(body, status)))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Replaces the global `fetch` with a mock that answers a plain-text body (or none) with the given status. */
export function stubFetchText(body: string | null, status: number) {
  const fetchMock = vi.fn(() => Promise.resolve(new Response(body, { status })))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Replaces the global `fetch` with a mock that fails like a network error. */
export function stubFetchNetworkError() {
  const fetchMock = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

type Handler = (init: RequestInit | undefined) => Response | Promise<Response>

/**
 * Replaces the global `fetch` with a fake API: `routes` maps `"METHOD /path"` to a handler. A
 * request with no handler fails the test loudly.
 */
export function stubApi(routes: Record<string, Handler>) {
  // La SPA solo llama a fetch con rutas en texto, nunca con Request ni URL.
  const fetchMock = vi.fn((input: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${input}`
    const handler = routes[key]
    if (!handler) {
      return Promise.reject(new Error(`Unexpected request: ${key}`))
    }
    return Promise.resolve(handler(init))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Body of a healthy `GET /health`. */
export const healthBody = { status: 'ok', version: 'abc12345', deployEnv: 'local' }
