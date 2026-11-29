import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

/** Key-value facts about the loaded catalog: `data_version`, `game_version`, `last_sync_at`. */
export const meta = sqliteTable('meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
})

/** Breedable Pals from palsphere-data, keyed by the lowercased game codename. */
export const pals = sqliteTable('pals', {
  codename: text('codename').primaryKey(),
  slug: text('slug').notNull(),
  name: text('name').notNull(),
  paldeckNo: text('paldeck_no').notNull(),
  element1: text('element1'),
  element2: text('element2'),
  combiRank: integer('combi_rank').notNull(),
  innatePassiveIds: text('innate_passive_ids', { mode: 'json' }).$type<string[]>().notNull(),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  dataVersion: text('data_version').notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
})

/** Passive skills from palsphere-data, keyed by their game id (original casing). */
export const passives = sqliteTable('passives', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  rank: integer('rank').notNull(),
  availability: text('availability', { mode: 'json' }).$type<string[]>().notNull(),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  dataVersion: text('data_version').notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
})

export type Pal = typeof pals.$inferSelect
export type Passive = typeof passives.$inferSelect
