import { sql } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { createDb } from '../../src/db/client'
import { testEnv } from '../env'

describe('createDb()', () => {
  it('runs a query against D1 through Drizzle', async () => {
    const db = createDb(testEnv.DB)

    expect(await db.get(sql`select 1 as one`)).toEqual({ one: 1 })
  })
})
