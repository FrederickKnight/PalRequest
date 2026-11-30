// Solo imports de paquetes: `scripts/catalog.ts` carga este archivo con Node, que no resuelve
// imports relativos sin extensión como lo hace el bundler del Worker.
import { z } from 'zod'

const gameCodename = /^[A-Za-z0-9_]+$/

const manifestSchema = z.object({
  revision: z.string().min(1),
  game: z.object({ version: z.string().min(1) }),
})

const speciesSchema = z.object({
  species: z
    .array(
      z.object({
        codename: z.string().regex(gameCodename),
        slug: z.string().nullable(),
        displayName: z.string().nullable(),
        elements: z.array(z.string().min(1)).max(2),
        zukanIndex: z.number().int(),
        zukanIndexSuffix: z.string(),
        isBreedable: z.boolean(),
        combiRank: z.number().int().nullable(),
        innatePassives: z.array(z.string()),
      }),
    )
    .min(1),
})

const skillsSchema = z.object({
  passiveSkills: z
    .array(
      z.object({
        id: z.string().regex(gameCodename),
        slug: z.string().min(1),
        name: z.string().min(1),
        description: z.string(),
        rank: z.number().int(),
        availability: z.array(z.string()),
      }),
    )
    .min(1),
})

/** One row of the `pals` table, as written by the catalog load. */
export type PalRow = {
  codename: string
  slug: string
  name: string
  paldeckNo: string
  element1: string | null
  element2: string | null
  combiRank: number
  innatePassiveIds: string[]
}

/** One row of the `passives` table, as written by the catalog load. */
export type PassiveRow = {
  id: string
  slug: string
  name: string
  description: string
  rank: number
  availability: string[]
}

/** The normalised palsphere-data catalog, ready to be written to D1. */
export type Catalog = {
  dataVersion: string
  gameVersion: string
  pals: PalRow[]
  passives: PassiveRow[]
  /** Innate passive names of a Pal that match no passive skill (e.g. `Abnormal`); they are skipped. */
  unresolvedInnatePassives: { codename: string; name: string }[]
}

/** Raw palsphere-data files, as downloaded. */
export type CatalogSource = { manifest: unknown; species: unknown; skills: unknown }

/**
 * Validates the raw palsphere-data files and normalises them into catalog rows. Only breedable Pals
 * are kept, because only those can be requested. Throws when a file does not have the expected
 * shape or a breedable Pal lacks a field the `pals` table requires.
 */
export function buildCatalog(source: CatalogSource): Catalog {
  const manifest = manifestSchema.parse(source.manifest)
  const { species } = speciesSchema.parse(source.species)
  const { passiveSkills } = skillsSchema.parse(source.skills)

  const passiveIdByName = new Map(passiveSkills.map((passive) => [passive.name, passive.id]))
  const unresolvedInnatePassives: Catalog['unresolvedInnatePassives'] = []
  const incomplete: string[] = []
  const pals: PalRow[] = []

  for (const pal of species) {
    if (!pal.isBreedable) {
      continue
    }
    if (
      pal.slug === null ||
      pal.displayName === null ||
      pal.combiRank === null ||
      pal.zukanIndex < 0
    ) {
      incomplete.push(pal.codename)
      continue
    }
    const codename = pal.codename.toLowerCase()
    const innatePassiveIds: string[] = []
    for (const name of pal.innatePassives) {
      const id = passiveIdByName.get(name)
      if (id === undefined) {
        unresolvedInnatePassives.push({ codename, name })
      } else {
        innatePassiveIds.push(id)
      }
    }
    pals.push({
      codename,
      slug: pal.slug,
      name: pal.displayName,
      paldeckNo: `${pal.zukanIndex}${pal.zukanIndexSuffix}`,
      element1: pal.elements[0]?.toLowerCase() ?? null,
      element2: pal.elements[1]?.toLowerCase() ?? null,
      combiRank: pal.combiRank,
      innatePassiveIds,
    })
  }

  if (incomplete.length > 0) {
    throw new Error(`Breedable Pals with missing fields: ${incomplete.join(', ')}`)
  }

  const passives = passiveSkills.map(({ id, slug, name, description, rank, availability }) => ({
    id,
    slug,
    name,
    description,
    rank,
    availability,
  }))

  return {
    dataVersion: manifest.revision,
    gameVersion: manifest.game.version,
    pals,
    passives,
    unresolvedInnatePassives,
  }
}

/** Renders a value as a SQL literal; strings are single-quoted with embedded quotes doubled. */
function literal(value: string | number | null): string {
  if (value === null) {
    return 'NULL'
  }
  if (typeof value === 'number') {
    return String(value)
  }
  return `'${value.replaceAll("'", "''")}'`
}

function upsert(table: string, key: string, row: Record<string, string | number | null>): string {
  const entries = Object.entries(row)
  const columns = entries.map(([column]) => column)
  const values = entries.map(([, value]) => literal(value))
  const updates = columns
    .filter((column) => column !== key)
    .map((column) => `${column} = excluded.${column}`)
  return (
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${values.join(', ')}) ` +
    `ON CONFLICT (${key}) DO UPDATE SET ${updates.join(', ')};`
  )
}

/**
 * SQL statements that load the catalog into D1, one per line: upserts every Pal and passive as
 * active with this data version, then deactivates the rows the catalog no longer contains (never
 * deletes them, so old requests keep resolving) and records the version in `meta`. Running them
 * again with the same catalog changes nothing but timestamps.
 */
export function catalogStatements(catalog: Catalog, now: number): string[] {
  const version = catalog.dataVersion
  const pals = catalog.pals.map((pal) =>
    upsert('pals', 'codename', {
      codename: pal.codename,
      slug: pal.slug,
      name: pal.name,
      paldeck_no: pal.paldeckNo,
      element1: pal.element1,
      element2: pal.element2,
      combi_rank: pal.combiRank,
      innate_passive_ids: JSON.stringify(pal.innatePassiveIds),
      // Toda fila que trae el catálogo queda activa; las que faltan se apagan después.
      active: 1,
      data_version: version,
      updated_at: now,
    }),
  )
  const passives = catalog.passives.map((passive) =>
    upsert('passives', 'id', {
      id: passive.id,
      slug: passive.slug,
      name: passive.name,
      description: passive.description,
      rank: passive.rank,
      availability: JSON.stringify(passive.availability),
      active: 1,
      data_version: version,
      updated_at: now,
    }),
  )
  const metaRows = { data_version: version, game_version: catalog.gameVersion, last_sync_at: now }
  return [
    ...pals,
    ...passives,
    `UPDATE pals SET active = 0, updated_at = ${now} WHERE data_version <> ${literal(version)} AND active = 1;`,
    `UPDATE passives SET active = 0, updated_at = ${now} WHERE data_version <> ${literal(version)} AND active = 1;`,
    ...Object.entries(metaRows).map(([key, value]) =>
      upsert('meta', 'key', { key, value: String(value) }),
    ),
  ]
}
