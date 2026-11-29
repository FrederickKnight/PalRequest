import { zValidator } from '@hono/zod-validator'
import type { ZodType } from 'zod'
import { AppError } from './errors'

type Target = 'json' | 'query' | 'param'

// El cuerpo se reporta como `body`, que es como lo nombra el cliente de la API.
const pathPrefix: Record<Target, string> = { json: 'body', query: 'query', param: 'param' }

/**
 * Validates a request part with a Zod schema. On failure it throws
 * `AppError(400, 'validation_failed')` whose details list every invalid field.
 */
export function validate<T extends Target, S extends ZodType>(target: T, schema: S) {
  return zValidator(target, schema, (result) => {
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: [pathPrefix[target], ...issue.path.map(String)].join('.'),
        message: issue.message,
      }))
      throw new AppError(400, 'validation_failed', 'Invalid request', details)
    }
  })
}
