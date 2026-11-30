import { asc, eq } from 'drizzle-orm'
import type { Db } from '../db/client'
import { pals, passives } from '../models'
import type { PalDto, PassiveDto } from '../schemas/requests'

/** Active Pals a friend can request, by name. */
export function listPals(db: Db): Promise<PalDto[]> {
  return db
    .select({
      codename: pals.codename,
      name: pals.name,
      paldeckNo: pals.paldeckNo,
      element1: pals.element1,
      element2: pals.element2,
    })
    .from(pals)
    .where(eq(pals.active, true))
    .orderBy(asc(pals.name))
}

/** Active passives a friend can request (D22), by name. */
export function listPassives(db: Db): Promise<PassiveDto[]> {
  return db
    .select({
      id: passives.id,
      name: passives.name,
      description: passives.description,
      rank: passives.rank,
    })
    .from(passives)
    .where(eq(passives.active, true))
    .orderBy(asc(passives.name))
}
