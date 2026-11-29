import type { ErrorHandler, NotFoundHandler } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import type { ErrorDetail, ErrorEnvelope } from '../schemas/errors'
import type { AppEnv } from './env'

/** Expected failure of a request, serialised by `onError` as the error envelope. */
export class AppError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: string,
    message: string,
    readonly details?: ErrorDetail[],
  ) {
    super(message)
    this.name = 'AppError'
  }
}

function envelope(code: string, message: string, details?: ErrorDetail[]): ErrorEnvelope {
  return { error: details ? { code, message, details } : { code, message } }
}

/** Turns any thrown error into the error envelope; unknown errors never leak their message. */
export const onError: ErrorHandler<AppEnv> = (err, c) => {
  if (err instanceof AppError) {
    return c.json(envelope(err.code, err.message, err.details), err.status)
  }
  // Errores de Hono (p. ej. JSON mal formado en el validador) ya traen un status y un mensaje seguros.
  if (err instanceof HTTPException) {
    return c.json(envelope('http_error', err.message), err.status)
  }
  console.error(err)
  return c.json(envelope('internal_error', 'Internal server error'), 500)
}

export const notFound: NotFoundHandler<AppEnv> = (c) =>
  c.json(envelope('not_found', 'Not found'), 404)
