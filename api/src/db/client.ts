import { drizzle } from 'drizzle-orm/d1'
import * as schema from '../models'

/**
 * Drizzle client over the D1 binding. Create one per request: it only wraps the binding,
 * there is no connection to open or pool.
 */
export function createDb(d1: D1Database) {
  return drizzle(d1, { schema })
}

export type Db = ReturnType<typeof createDb>
