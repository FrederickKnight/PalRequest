import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const roles = ['friend', 'admin'] as const

/** What an account may do: `admin` runs the queue and creates invites. */
export type Role = (typeof roles)[number]

/** Accounts. `username` keeps the casing the user typed; `username_key` makes it unique ignoring case. */
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  username: text('username').notNull(),
  usernameKey: text('username_key').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: roles }).notNull(),
  // Único: la base de datos garantiza que una invite no registre dos cuentas, incluso en carrera.
  // Nulo solo para el admin creado en /setup.
  inviteId: text('invite_id').unique(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
})

/** Single-use invites, keyed by the SHA-256 of their token: the token itself is never stored. */
export const invites = sqliteTable('invites', {
  id: text('id').primaryKey(),
  createdBy: text('created_by')
    .notNull()
    .references(() => users.id),
  usedAt: integer('used_at', { mode: 'timestamp_ms' }),
  expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
})

/** Signed-in sessions, keyed by the SHA-256 of the cookie token. */
export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [index('sessions_user_id_idx').on(table.userId)],
)

export type User = typeof users.$inferSelect
export type Invite = typeof invites.$inferSelect
