import { index, integer, primaryKey, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core'
import { genders, requestStatuses } from '../lib/request-values'
import { users } from './accounts'
import { pals, passives } from './catalog'

/**
 * A friend's request for one Pal. The active limit is also enforced by hand-written triggers
 * (migration `add_active_limit_triggers`).
 */
export const requests = sqliteTable(
  'requests',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    palCodename: text('pal_codename')
      .notNull()
      .references(() => pals.codename),
    gender: text('gender', { enum: genders }).notNull(),
    note: text('note').notNull(),
    status: text('status', { enum: requestStatuses }).notNull(),
    dataVersion: text('data_version').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [index('requests_user_status_idx').on(table.userId, table.status)],
)

/** Passives of a request, in the order the friend picked them (`slot` 1..4). */
export const requestPassives = sqliteTable(
  'request_passives',
  {
    requestId: text('request_id')
      .notNull()
      .references(() => requests.id, { onDelete: 'cascade' }),
    passiveId: text('passive_id')
      .notNull()
      .references(() => passives.id),
    slot: integer('slot').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.requestId, table.passiveId] }),
    unique('request_passives_slot_unique').on(table.requestId, table.slot),
  ],
)

export type Request = typeof requests.$inferSelect
