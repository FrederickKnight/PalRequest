import { createDb } from '../../src/db/client'
import { meta, pals, passives } from '../../src/models'
import { testEnv } from '../env'

/** `data_version` of the seeded catalog. */
export const DATA_VERSION = 'rev-test'

const pal = (codename: string, name: string, active = true) => ({
  codename,
  slug: codename,
  name,
  paldeckNo: '1',
  element1: 'normal',
  element2: null,
  combiRank: 1,
  innatePassiveIds: [],
  active,
  dataVersion: DATA_VERSION,
  updatedAt: new Date(0),
})

const passive = (id: string, name: string, rank: number, active = true) => ({
  id,
  slug: id.toLowerCase(),
  name,
  description: `${name} effect`,
  rank,
  availability: [],
  active,
  dataVersion: DATA_VERSION,
  updatedAt: new Date(0),
})

/**
 * Replaces the catalog with a small one: Pals `lamball` and `cattiva` (plus an inactive `gone`),
 * passives `Legend`, `Swift`, `Nimble`, `Runner`, `Lucky` (plus an inactive `Old`), and its
 * `data_version`. Requests and accounts must be reset first (foreign keys).
 */
export async function seedCatalog({ withVersion = true } = {}) {
  const db = createDb(testEnv.DB)
  await testEnv.DB.batch([
    testEnv.DB.prepare('DELETE FROM pals'),
    testEnv.DB.prepare('DELETE FROM passives'),
    testEnv.DB.prepare('DELETE FROM meta'),
  ])
  await db
    .insert(pals)
    .values([pal('lamball', 'Lamball'), pal('cattiva', 'Cattiva'), pal('gone', 'Gone', false)])
  await db
    .insert(passives)
    .values([
      passive('Legend', 'Legend', 5),
      passive('Swift', 'Swift', 3),
      passive('Nimble', 'Nimble', 1),
      passive('Runner', 'Runner', 2),
      passive('Lucky', 'Lucky', 4),
      passive('Old', 'Old', 1, false),
    ])
  if (withVersion) {
    await db.insert(meta).values({ key: 'data_version', value: DATA_VERSION })
  }
}

/** A valid request body for `lamball`, overridable field by field. */
export const requestBodyFor = (overrides: Record<string, unknown> = {}) => ({
  palCodename: 'lamball',
  passiveIds: ['Legend', 'Swift'],
  gender: 'female',
  note: 'For the base',
  ...overrides,
})
