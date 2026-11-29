/** One invalid field of a `validation_failed` error. */
export type ErrorDetail = { path: string; message: string }

/** Error answered by the API: the HTTP status plus the `code`, `message` and `details` of its envelope. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: ErrorDetail[] = [],
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

// Opcional en todos los niveles: un 502 del proxy o de Cloudflare no trae el envelope de la API.
type ErrorBody = {
  error?: { code?: string; message?: string; details?: ErrorDetail[] }
} | null

/**
 * Sends a request to the API and returns its JSON body (`undefined` for a 204); a non-2xx answer
 * throws an `ApiError`.
 */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init)
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ErrorBody
    throw new ApiError(
      res.status,
      body?.error?.code ?? 'http_error',
      body?.error?.message ?? `Request failed with status ${res.status}`,
      body?.error?.details,
    )
  }
  if (res.status === 204) {
    return undefined as T
  }
  return (await res.json()) as T
}

/** Sends `body` as JSON with `method` (POST by default). */
export function sendJson<T>(path: string, body?: unknown, method = 'POST'): Promise<T> {
  return apiFetch<T>(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}

/** A message to show the user for a failed call: field errors, the API message or a network failure. */
export function errorText(err: unknown): string {
  if (err instanceof ApiError) {
    return err.details.length > 0
      ? err.details
          .map((detail) => `${detail.path.replace(/^body\./, '')}: ${detail.message}`)
          .join('. ')
      : err.message
  }
  return 'Could not reach the server'
}

/** Body of `GET /health`. */
export type Health = { status: 'ok'; version: string; deployEnv: string }

/** Asks the Worker whether it is up, and which version and target it runs. */
export const getHealth = () => apiFetch<Health>('/health')
