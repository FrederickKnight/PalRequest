import { z } from 'zod'
import { genders, requestStatuses, type Gender, type RequestStatus } from '../lib/request-values'

/** Most passives a Pal can carry, so the most a request can ask for. */
export const MAX_PASSIVES = 4

/** Longest note a request can carry. */
export const MAX_NOTE = 500

/** Body of `POST /api/v1/requests` and `PUT /api/v1/requests/:id`. */
export const requestBody = z.object({
  palCodename: z.string().regex(/^[a-z0-9_]+$/),
  passiveIds: z
    .array(z.string().min(1).max(64))
    .max(MAX_PASSIVES)
    .refine((ids) => new Set(ids).size === ids.length, 'Passives must not repeat'),
  gender: z.enum(genders),
  note: z.string().trim().max(MAX_NOTE),
})

/** `:id` of a request route. */
export const requestParams = z.object({ id: z.uuid() })

/** Body of `POST /api/v1/admin/requests/:id/status`. */
export const statusBody = z.object({ status: z.enum(requestStatuses) })

/** Query of `GET /api/v1/admin/requests`: optional status and user filters. */
export const adminRequestsQuery = z.object({
  status: z.enum(requestStatuses).optional(),
  userId: z.uuid().optional(),
})

/** A catalog Pal as the request form shows it. */
export type PalDto = {
  codename: string
  name: string
  paldeckNo: string
  element1: string | null
  element2: string | null
}

/** A catalog passive as the request form shows it. */
export type PassiveDto = { id: string; name: string; description: string; rank: number }

/** A request as the API returns it; `user` is who asked for it. */
export type RequestDto = {
  id: string
  status: RequestStatus
  gender: Gender
  note: string
  pal: PalDto
  passives: PassiveDto[]
  user: { id: string; username: string }
  createdAt: string
  updatedAt: string
}

/** Answer of `GET /api/v1/requests/mine`. */
export type MyRequestsDto = { requests: RequestDto[]; active: number; limit: number }

export type RequestBody = z.infer<typeof requestBody>
export type AdminRequestsQuery = z.infer<typeof adminRequestsQuery>
