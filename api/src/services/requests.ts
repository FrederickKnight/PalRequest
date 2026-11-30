import { and, asc, desc, eq, inArray, type SQL } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { Db } from '../db/client'
import { errorMentions } from '../lib/db-errors'
import { AppError } from '../lib/errors'
import { newId } from '../lib/ids'
import { ACTIVE_LIMIT, activeStatuses, type RequestStatus } from '../lib/request-values'
import { toIso } from '../lib/time'
import { meta, pals, passives, requestPassives, requests, users } from '../models'
import type { UserDto } from '../schemas/accounts'
import type {
  AdminRequestsQuery,
  MyRequestsDto,
  PassiveDto,
  RequestBody,
  RequestDto,
} from '../schemas/requests'

/** What the request services need. */
export type RequestDeps = { db: Db; now: number }

// Mensaje del RAISE de los triggers de la migración add_active_limit_triggers.
const LIMIT_TRIGGER_MESSAGE = 'active_limit_reached'

const isActive = (status: RequestStatus) => activeStatuses.includes(status)

const limitReached = () =>
  new AppError(409, 'active_limit_reached', `You already have ${ACTIVE_LIMIT} unfinished requests`)
const notFound = () => new AppError(404, 'request_not_found', 'Unknown request')

/** Runs `write`, turning a limit trigger rejection into the friendly 409. */
async function guardLimit(write: () => Promise<unknown>): Promise<void> {
  try {
    await write()
  } catch (err) {
    if (errorMentions(err, LIMIT_TRIGGER_MESSAGE)) {
      throw limitReached()
    }
    throw err
  }
}

function countActive(db: Db, userId: string): Promise<number> {
  return db.$count(
    requests,
    and(eq(requests.userId, userId), inArray(requests.status, [...activeStatuses])),
  )
}

/** Rejects a Pal or passive that is not an active catalog entry (400). */
async function checkCatalog(db: Db, body: RequestBody): Promise<void> {
  const pal = await db
    .select({ codename: pals.codename })
    .from(pals)
    .where(and(eq(pals.codename, body.palCodename), eq(pals.active, true)))
    .get()
  if (!pal) {
    throw new AppError(400, 'pal_not_found', 'Unknown Pal')
  }
  if (body.passiveIds.length === 0) {
    return
  }
  const found = await db
    .select({ id: passives.id })
    .from(passives)
    .where(and(inArray(passives.id, body.passiveIds), eq(passives.active, true)))
  if (found.length !== body.passiveIds.length) {
    throw new AppError(400, 'passive_not_found', 'Unknown passive')
  }
}

async function currentDataVersion(db: Db): Promise<string> {
  const row = await db
    .select({ value: meta.value })
    .from(meta)
    .where(eq(meta.key, 'data_version'))
    .get()
  if (!row) {
    throw new Error('The catalog has no data_version: run make catalog')
  }
  return row.value
}

/** Requests matching `where`, newest first, with their Pal, passives (in slot order) and owner. */
async function findRequests(db: Db, where: SQL | undefined): Promise<RequestDto[]> {
  const rows = await db
    .select({
      id: requests.id,
      status: requests.status,
      gender: requests.gender,
      note: requests.note,
      createdAt: requests.createdAt,
      updatedAt: requests.updatedAt,
      pal: {
        codename: pals.codename,
        name: pals.name,
        paldeckNo: pals.paldeckNo,
        element1: pals.element1,
        element2: pals.element2,
      },
      user: { id: users.id, username: users.username },
    })
    .from(requests)
    .innerJoin(pals, eq(requests.palCodename, pals.codename))
    .innerJoin(users, eq(requests.userId, users.id))
    .where(where)
    .orderBy(desc(requests.createdAt), desc(requests.id))
  if (rows.length === 0) {
    return []
  }
  // Subconsulta y no una lista de ids: D1 admite como mucho 100 parámetros por consulta.
  const passiveRowsFound = await db
    .select({
      requestId: requestPassives.requestId,
      id: passives.id,
      name: passives.name,
      description: passives.description,
      rank: passives.rank,
    })
    .from(requestPassives)
    .innerJoin(passives, eq(requestPassives.passiveId, passives.id))
    .where(
      inArray(
        requestPassives.requestId,
        db.select({ id: requests.id }).from(requests).where(where),
      ),
    )
    .orderBy(asc(requestPassives.slot))
  const byRequest = new Map<string, PassiveDto[]>()
  for (const { requestId, ...passive } of passiveRowsFound) {
    byRequest.set(requestId, [...(byRequest.get(requestId) ?? []), passive])
  }
  return rows.map((row) => ({
    ...row,
    passives: byRequest.get(row.id) ?? [],
    createdAt: toIso(row.createdAt.getTime()),
    updatedAt: toIso(row.updatedAt.getTime()),
  }))
}

/** The full DTO of a request the caller has just written or checked, so it always exists. */
async function getRequest(db: Db, id: string): Promise<RequestDto> {
  const [request] = await findRequests(db, eq(requests.id, id))
  // Sin comprobación de 404: los únicos llamadores acaban de crear o leer esta fila, así que la rama
  // nunca se ejecutaría y quedaría sin cubrir.
  return request as RequestDto
}

/** A request of `user`, or 404 when it does not exist or belongs to someone else. */
async function ownRequest(db: Db, user: UserDto, id: string) {
  const row = await db
    .select({ userId: requests.userId, status: requests.status })
    .from(requests)
    .where(eq(requests.id, id))
    .get()
  if (!row || row.userId !== user.id) {
    throw notFound()
  }
  return row
}

/** Creates a `pending` request for `user`, refusing a sixth unfinished one (409). */
export async function createRequest(
  { db, now }: RequestDeps,
  user: UserDto,
  body: RequestBody,
): Promise<RequestDto> {
  await checkCatalog(db, body)
  if ((await countActive(db, user.id)) >= ACTIVE_LIMIT) {
    throw limitReached()
  }
  const id = newId()
  const dataVersion = await currentDataVersion(db)
  await guardLimit(() =>
    db.batch([
      db.insert(requests).values({
        id,
        userId: user.id,
        palCodename: body.palCodename,
        gender: body.gender,
        note: body.note,
        status: 'pending',
        dataVersion,
        createdAt: new Date(now),
        updatedAt: new Date(now),
      }),
      ...insertPassives(db, id, body.passiveIds),
    ]),
  )
  return getRequest(db, id)
}

function insertPassives(db: Db, requestId: string, passiveIds: string[]): BatchItem<'sqlite'>[] {
  // Sin pasivas no hay INSERT: Drizzle no acepta values([]).
  if (passiveIds.length === 0) {
    return []
  }
  return [
    db
      .insert(requestPassives)
      .values(passiveIds.map((passiveId, i) => ({ requestId, passiveId, slot: i + 1 }))),
  ]
}

/** Replaces the Pal, passives, gender and note of an own `pending` request (409 once started). */
export async function updateRequest(
  { db, now }: RequestDeps,
  user: UserDto,
  id: string,
  body: RequestBody,
): Promise<RequestDto> {
  const request = await ownRequest(db, user, id)
  if (request.status !== 'pending') {
    throw new AppError(409, 'request_not_editable', 'Only pending requests can be edited')
  }
  await checkCatalog(db, body)
  await db.batch([
    db
      .update(requests)
      .set({
        palCodename: body.palCodename,
        gender: body.gender,
        note: body.note,
        updatedAt: new Date(now),
      })
      .where(eq(requests.id, id)),
    db.delete(requestPassives).where(eq(requestPassives.requestId, id)),
    ...insertPassives(db, id, body.passiveIds),
  ])
  return getRequest(db, id)
}

/** Cancels an own unfinished request (409 when it is already completed or cancelled). */
export async function cancelRequest(
  { db, now }: RequestDeps,
  user: UserDto,
  id: string,
): Promise<RequestDto> {
  const request = await ownRequest(db, user, id)
  if (!isActive(request.status)) {
    throw new AppError(409, 'request_not_cancellable', 'This request is already finished')
  }
  await db
    .update(requests)
    .set({ status: 'cancelled', updatedAt: new Date(now) })
    .where(eq(requests.id, id))
  return getRequest(db, id)
}

/** Requests of `user`, newest first, plus how many count against the limit. */
export async function listMyRequests(db: Db, user: UserDto): Promise<MyRequestsDto> {
  const list = await findRequests(db, eq(requests.userId, user.id))
  return {
    requests: list,
    active: list.filter((request) => isActive(request.status)).length,
    limit: ACTIVE_LIMIT,
  }
}

/** Every request (admin queue), newest first, optionally filtered by status and owner. */
export function listAllRequests(db: Db, query: AdminRequestsQuery): Promise<RequestDto[]> {
  return findRequests(
    db,
    and(
      query.status ? eq(requests.status, query.status) : undefined,
      query.userId ? eq(requests.userId, query.userId) : undefined,
    ),
  )
}

/**
 * Sets any status on a request (admin). Moving a finished request back to an active status counts
 * against its owner's limit (409).
 */
export async function setRequestStatus(
  { db, now }: RequestDeps,
  id: string,
  status: RequestStatus,
): Promise<RequestDto> {
  const request = await db
    .select({ userId: requests.userId, status: requests.status })
    .from(requests)
    .where(eq(requests.id, id))
    .get()
  if (!request) {
    throw notFound()
  }
  if (
    isActive(status) &&
    !isActive(request.status) &&
    (await countActive(db, request.userId)) >= ACTIVE_LIMIT
  ) {
    throw limitReached()
  }
  await guardLimit(() =>
    db
      .update(requests)
      .set({ status, updatedAt: new Date(now) })
      .where(eq(requests.id, id)),
  )
  return getRequest(db, id)
}
