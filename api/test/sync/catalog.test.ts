import { asc } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { createDb } from '../../src/db/client'
import { meta, pals, passives } from '../../src/models'
import { buildCatalog, catalogStatements, type CatalogSource } from '../../src/sync/catalog'
import { testEnv } from '../env'

const NOW = 1_800_000_000_000

/** A breedable species entry with every field the catalog reads; extra upstream fields included. */
function species(overrides: Record<string, unknown>) {
  return {
    codename: 'SakuraSaurus',
    slug: 'broncherry',
    displayName: 'Broncherry',
    elements: ['Leaf'],
    zukanIndex: 85,
    zukanIndexSuffix: '',
    isBreedable: true,
    combiRank: 860,
    innatePassives: [],
    stats: { hp: 120 },
    ...overrides,
  }
}

const legend = {
  id: 'Legend',
  slug: 'legend',
  name: 'Legend',
  description: "Can't be stopped. Attack +20%",
  rank: 4,
  availability: [],
  legendary: true,
}
const brave = {
  id: 'PAL_ALLAttack_up1',
  slug: 'brave',
  name: 'Brave',
  description: 'Attack +10%',
  rank: 1,
  availability: ['wild'],
}

function source(revision: string, speciesList: unknown[], passiveList: unknown[]): CatalogSource {
  return {
    manifest: { revision, extractedAt: revision, game: { version: '1.0.5' }, datasets: [] },
    species: { contract: 'sphere-data/v1', species: speciesList },
    skills: { activeSkills: [], passiveSkills: passiveList },
  }
}

const jetragon = species({
  codename: 'JetDragon',
  slug: 'jetragon',
  displayName: 'Jetragon',
  elements: ['Dragon'],
  zukanIndex: 111,
  combiRank: 10,
  innatePassives: ['Legend', 'Abnormal'],
})
const turtacleTerra = species({
  codename: 'TentacleTurtle_Ground',
  slug: 'turtacle-terra',
  displayName: 'Turtacle Terra',
  elements: ['Water', 'Earth'],
  zukanIndex: 37,
  zukanIndexSuffix: 'B',
  combiRank: 1330,
})
const worldTreeDragon = species({
  codename: 'WorldTreeDragon',
  slug: 'world-tree-dragon',
  displayName: 'World Tree Dragon',
  elements: [],
  zukanIndex: 300,
  combiRank: 5,
})
const raidHand = species({
  codename: 'RAID_YakushimaBoss002_Hand_Left',
  slug: null,
  displayName: null,
  isBreedable: false,
  zukanIndex: -1,
  combiRank: null,
})

const full = source('rev-1', [jetragon, turtacleTerra, worldTreeDragon, raidHand], [legend, brave])

async function load(statements: string[]) {
  await testEnv.DB.batch(statements.map((statement) => testEnv.DB.prepare(statement)))
}

const db = () => createDb(testEnv.DB)
const allPals = () => db().select().from(pals).orderBy(asc(pals.codename))
const allPassives = () => db().select().from(passives).orderBy(asc(passives.id))

beforeEach(async () => {
  await testEnv.DB.batch([
    testEnv.DB.prepare('DELETE FROM pals'),
    testEnv.DB.prepare('DELETE FROM passives'),
    testEnv.DB.prepare('DELETE FROM meta'),
  ])
})

describe('buildCatalog()', () => {
  it('keeps only breedable Pals and normalises them into rows', () => {
    const catalog = buildCatalog(full)

    expect(catalog.dataVersion).toBe('rev-1')
    expect(catalog.gameVersion).toBe('1.0.5')
    expect(catalog.pals).toEqual([
      {
        codename: 'jetdragon',
        slug: 'jetragon',
        name: 'Jetragon',
        paldeckNo: '111',
        element1: 'dragon',
        element2: null,
        combiRank: 10,
        innatePassiveIds: ['Legend'],
      },
      {
        codename: 'tentacleturtle_ground',
        slug: 'turtacle-terra',
        name: 'Turtacle Terra',
        paldeckNo: '37B',
        element1: 'water',
        element2: 'earth',
        combiRank: 1330,
        innatePassiveIds: [],
      },
      {
        codename: 'worldtreedragon',
        slug: 'world-tree-dragon',
        name: 'World Tree Dragon',
        paldeckNo: '300',
        element1: null,
        element2: null,
        combiRank: 5,
        innatePassiveIds: [],
      },
    ])
  })

  it('keeps every passive with only the fields the table stores', () => {
    expect(buildCatalog(full).passives).toEqual([
      {
        id: 'Legend',
        slug: 'legend',
        name: 'Legend',
        description: "Can't be stopped. Attack +20%",
        rank: 4,
        availability: [],
      },
      {
        id: 'PAL_ALLAttack_up1',
        slug: 'brave',
        name: 'Brave',
        description: 'Attack +10%',
        rank: 1,
        availability: ['wild'],
      },
    ])
  })

  it('reports innate passive names that match no passive skill', () => {
    expect(buildCatalog(full).unresolvedInnatePassives).toEqual([
      { codename: 'jetdragon', name: 'Abnormal' },
    ])
  })

  it('throws when a breedable Pal lacks a required field', () => {
    const broken = source(
      'rev-1',
      [
        species({ codename: 'NoSlug', slug: null }),
        species({ codename: 'NoName', displayName: null }),
        species({ codename: 'NoRank', combiRank: null }),
        species({ codename: 'NoPaldeck', zukanIndex: -1 }),
      ],
      [brave],
    )

    expect(() => buildCatalog(broken)).toThrow(
      'Breedable Pals with missing fields: NoSlug, NoName, NoRank, NoPaldeck',
    )
  })

  it.each([
    ['manifest', { ...full, manifest: { game: { version: '1.0.5' } } }],
    ['species', { ...full, species: { species: [] } }],
    ['skills', { ...full, skills: { passiveSkills: [{ ...brave, id: 'bad id' }] } }],
  ])('throws when the %s file does not have the expected shape', (_, broken) => {
    expect(() => buildCatalog(broken)).toThrow()
  })
})

describe('catalogStatements()', () => {
  it('returns one statement per line', () => {
    const statements = catalogStatements(buildCatalog(full), NOW)

    expect(statements.every((statement) => !statement.includes('\n'))).toBe(true)
  })

  it('loads the catalog into the tables the models describe', async () => {
    await load(catalogStatements(buildCatalog(full), NOW))

    const [jetdragon] = await allPals()
    expect(jetdragon).toEqual({
      codename: 'jetdragon',
      slug: 'jetragon',
      name: 'Jetragon',
      paldeckNo: '111',
      element1: 'dragon',
      element2: null,
      combiRank: 10,
      innatePassiveIds: ['Legend'],
      active: true,
      dataVersion: 'rev-1',
      updatedAt: new Date(NOW),
    })
    const loaded = (await allPassives()).map(({ id, description, availability, active }) => ({
      id,
      description,
      availability,
      active,
    }))
    expect(loaded).toEqual([
      {
        id: 'Legend',
        description: "Can't be stopped. Attack +20%",
        availability: [],
        active: true,
      },
      { id: 'PAL_ALLAttack_up1', description: 'Attack +10%', availability: ['wild'], active: true },
    ])
    expect(await db().select().from(meta).orderBy(asc(meta.key))).toEqual([
      { key: 'data_version', value: 'rev-1' },
      { key: 'game_version', value: '1.0.5' },
      { key: 'last_sync_at', value: String(NOW) },
    ])
  })

  it('can be run twice without duplicating anything', async () => {
    const statements = catalogStatements(buildCatalog(full), NOW)
    await load(statements)
    await load(statements)

    expect(await allPals()).toHaveLength(3)
    expect(await allPassives()).toHaveLength(2)
  })

  it('deactivates, never deletes, rows a newer catalog no longer contains', async () => {
    await load(catalogStatements(buildCatalog(full), NOW))
    const next = source('rev-2', [jetragon, worldTreeDragon], [legend])
    await load(catalogStatements(buildCatalog(next), NOW + 1))

    expect((await allPals()).map(({ codename, active }) => ({ codename, active }))).toEqual([
      { codename: 'jetdragon', active: true },
      { codename: 'tentacleturtle_ground', active: false },
      { codename: 'worldtreedragon', active: true },
    ])
    expect((await allPassives()).map(({ id, active }) => ({ id, active }))).toEqual([
      { id: 'Legend', active: true },
      { id: 'PAL_ALLAttack_up1', active: false },
    ])
  })

  it('reactivates a row that comes back in a later catalog', async () => {
    const rev2 = source('rev-2', [jetragon], [legend])
    const rev3 = source('rev-3', [jetragon, turtacleTerra], [legend])
    await load(catalogStatements(buildCatalog(full), NOW))
    await load(catalogStatements(buildCatalog(rev2), NOW + 1))
    await load(catalogStatements(buildCatalog(rev3), NOW + 2))

    const turtle = (await allPals()).find((pal) => pal.codename === 'tentacleturtle_ground')
    expect(turtle).toMatchObject({ active: true, dataVersion: 'rev-3' })
  })
})
