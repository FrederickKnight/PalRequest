import { getTableConfig } from 'drizzle-orm/sqlite-core'
import { describe, expect, it } from 'vitest'
import { requestPassives, requests } from '../../src/models'

/** Every foreign key of a table as `column -> table.column`. */
function foreignKeys(table: typeof requests | typeof requestPassives) {
  // reference() ejecuta el callback de `.references()`, que en ejecución Drizzle nunca llama.
  return getTableConfig(table).foreignKeys.map((fk) => {
    const { columns, foreignColumns } = fk.reference()
    const from = columns.map((column) => column.name).join()
    const to = foreignColumns.map((column) => `${getTableConfig(column.table).name}.${column.name}`)
    return `${from} -> ${to.join()}`
  })
}

describe('request models', () => {
  it('links a request to its owner and its Pal', () => {
    expect(foreignKeys(requests).sort()).toEqual([
      'pal_codename -> pals.codename',
      'user_id -> users.id',
    ])
  })

  it('links each requested passive to its request and to the catalog', () => {
    expect(foreignKeys(requestPassives).sort()).toEqual([
      'passive_id -> passives.id',
      'request_id -> requests.id',
    ])
  })
})
