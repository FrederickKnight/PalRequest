import { apiFetch, sendJson } from './api'

export const statuses = ['pending', 'in_progress', 'completed', 'cancelled'] as const

/** Where a request stands. */
export type RequestStatus = (typeof statuses)[number]

/** Gender the friend wants. */
export type Gender = 'male' | 'female' | 'any'

/** A catalog Pal. */
export type Pal = {
  codename: string
  name: string
  paldeckNo: string
  element1: string | null
  element2: string | null
}

/** A catalog passive. */
export type Passive = { id: string; name: string; description: string; rank: number }

/** A request as the API returns it. */
export type PalRequest = {
  id: string
  status: RequestStatus
  gender: Gender
  note: string
  pal: Pal
  passives: Passive[]
  user: { id: string; username: string }
  createdAt: string
  updatedAt: string
}

/** What the request form sends. */
export type RequestInput = {
  palCodename: string
  passiveIds: string[]
  gender: Gender
  note: string
}

/** My requests plus how many count against the limit. */
export type MyRequests = { requests: PalRequest[]; active: number; limit: number }

/** Most passives a request can ask for (a Pal carries at most 4). */
export const MAX_PASSIVES = 4

/** Whether a status still counts against the limit. */
export const isActive = (status: RequestStatus) => status === 'pending' || status === 'in_progress'

export const getPals = () => apiFetch<Pal[]>('/api/v1/catalog/pals')

export const getPassives = () => apiFetch<Passive[]>('/api/v1/catalog/passives')

export const getMyRequests = () => apiFetch<MyRequests>('/api/v1/requests/mine')

export const createRequest = (input: RequestInput) =>
  sendJson<PalRequest>('/api/v1/requests', input)

export const updateRequest = (id: string, input: RequestInput) =>
  sendJson<PalRequest>(`/api/v1/requests/${id}`, input, 'PUT')

export const cancelRequest = (id: string) => sendJson<PalRequest>(`/api/v1/requests/${id}/cancel`)

/** Every request (admins only), optionally of one status. */
export const listAllRequests = (status?: RequestStatus) =>
  apiFetch<PalRequest[]>(`/api/v1/admin/requests${status ? `?status=${status}` : ''}`)

/** Sets a request's status (admins only). */
export const setRequestStatus = (id: string, status: RequestStatus) =>
  sendJson<PalRequest>(`/api/v1/admin/requests/${id}/status`, { status })
