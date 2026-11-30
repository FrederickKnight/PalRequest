/**
 * Downloads the palsphere-data catalog, normalises it and writes `.catalog/catalog.sql` (the
 * statements that load it into D1) plus `pals.json` and `passives.json` to inspect the rows. Run it
 * through `make catalog env=<target>`, which then applies the SQL to that target's D1.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildCatalog, catalogStatements } from '../src/sync/catalog.ts'

const BASE_URL = 'https://palsphere.app/data/v1'
const OUT_DIR = '.catalog'
// Identificable pero genérico: no lleva datos personales del autor.
const USER_AGENT = 'PalRequest/0.1 (private fan site; catalog load)'

async function download(file: string): Promise<unknown> {
  const res = await fetch(`${BASE_URL}/${file}`, { headers: { 'User-Agent': USER_AGENT } })
  if (!res.ok) {
    throw new Error(`${file}: HTTP ${res.status}`)
  }
  return res.json()
}

const [manifest, species, skills] = await Promise.all([
  download('manifest.json'),
  download('species.json'),
  download('skills.json'),
])
const catalog = buildCatalog({ manifest, species, skills })
const statements = catalogStatements(catalog, Date.now())

mkdirSync(OUT_DIR, { recursive: true })
writeFileSync(join(OUT_DIR, 'catalog.sql'), `${statements.join('\n')}\n`)
writeFileSync(join(OUT_DIR, 'pals.json'), `${JSON.stringify(catalog.pals, null, 2)}\n`)
writeFileSync(join(OUT_DIR, 'passives.json'), `${JSON.stringify(catalog.passives, null, 2)}\n`)

console.log(`Catalog ${catalog.dataVersion} (game ${catalog.gameVersion})`)
console.log(`  pals: ${catalog.pals.length}, passives: ${catalog.passives.length}`)
for (const { codename, name } of catalog.unresolvedInnatePassives) {
  console.log(`  skipped innate passive "${name}" of ${codename}: no passive skill has that name`)
}
console.log(`Wrote ${statements.length} statements to ${OUT_DIR}/catalog.sql`)
