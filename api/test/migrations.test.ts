import { describe, expect, it } from 'vitest'
import { testEnv } from './env'

describe('migration pipeline', () => {
  it('creates the d1_migrations table on a clean database', async () => {
    const table = await testEnv.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'd1_migrations'",
    ).first()

    expect(table).not.toBeNull()
  })

  it('applies and records every file in migrations/, in order', async () => {
    const query = testEnv.DB.prepare('SELECT name FROM d1_migrations ORDER BY id')
    const { results } = await query.all<{ name: string }>()

    expect(results.map((row) => row.name)).toEqual(
      testEnv.TEST_MIGRATIONS.map((migration) => migration.name),
    )
  })
})
