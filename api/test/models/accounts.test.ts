import { getTableConfig } from 'drizzle-orm/sqlite-core'
import { describe, expect, it } from 'vitest'
import { invites, sessions } from '../../src/models'

/** Every foreign key of a table as `column -> table.column`. */
function foreignKeys(table: typeof invites | typeof sessions) {
  // reference() ejecuta el callback de `.references()`: en ejecución Drizzle nunca lo llama, solo
  // drizzle-kit al generar migraciones, así que sin esto quedaría sin cubrir.
  return getTableConfig(table).foreignKeys.map((fk) => {
    const { columns, foreignColumns } = fk.reference()
    const from = columns.map((column) => column.name).join()
    const to = foreignColumns.map((column) => `${getTableConfig(column.table).name}.${column.name}`)
    return `${from} -> ${to.join()}`
  })
}

describe('account models', () => {
  it('links invites to the admin who created them', () => {
    expect(foreignKeys(invites)).toEqual(['created_by -> users.id'])
  })

  it('links sessions to their user', () => {
    expect(foreignKeys(sessions)).toEqual(['user_id -> users.id'])
  })
})
