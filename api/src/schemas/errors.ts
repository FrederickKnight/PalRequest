import { z } from 'zod'

/** One invalid field of a request, as reported by a `validation_failed` error. */
export const errorDetailSchema = z.object({
  path: z.string(),
  message: z.string(),
})

/**
 * Body of every error response of the API: `{ error: { code, message, details? } }`.
 * `code` is a snake_case identifier; `details` is only present on validation errors.
 */
export const errorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string().regex(/^[a-z][a-z0-9_]*$/),
    message: z.string(),
    details: z.array(errorDetailSchema).optional(),
  }),
})

export type ErrorDetail = z.infer<typeof errorDetailSchema>
export type ErrorEnvelope = z.infer<typeof errorEnvelopeSchema>
