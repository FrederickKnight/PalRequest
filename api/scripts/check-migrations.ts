/**
 * Fails when the Drizzle models and the committed migrations drift apart, i.e. a model changed
 * without running `make migrate-create`. Runs drizzle-kit against a temporary copy of
 * `migrations/`, so the repo is never touched.
 */
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'

const sqlFiles = (dir: string) => readdirSync(dir).filter((file) => file.endsWith('.sql'))

function fail(message: string): void {
  console.error(message)
  process.exitCode = 1
}

const out = mkdtempSync(join(tmpdir(), 'palrequest-migrations-'))
try {
  cpSync('migrations', out, { recursive: true })
  const before = new Set(sqlFiles(out))

  // Binario local: así funciona tanto con `pnpm check-migrations` como con `node` directo.
  // `--out` relativo: con una ruta absoluta drizzle-kit no encuentra los snapshots y aun así sale con 0.
  const result = spawnSync(
    join('node_modules', '.bin', 'drizzle-kit'),
    ['generate', '--dialect', 'sqlite', '--schema', './src/models', '--out', relative('.', out)],
    { encoding: 'utf8' },
  )
  const output = `${result.stdout}${result.stderr}`

  const added = sqlFiles(out).filter((file) => !before.has(file))
  if (result.status !== 0 || /error/i.test(output)) {
    fail(`drizzle-kit failed, so the migrations could not be checked:\n${output}`)
  } else if (added.length > 0) {
    fail(
      `Models and migrations have drifted: drizzle-kit would generate ${added.join(', ')}.\n` +
        'Run `make migrate-create name=<change>` and commit the migration.',
    )
  } else {
    console.log('Migrations match the models.')
  }
} finally {
  rmSync(out, { recursive: true, force: true })
}
