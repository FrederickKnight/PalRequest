/**
 * Whether `err` (or any error in its `cause` chain) is SQLite rejecting a duplicate in `column`,
 * written as `table.column`. Drizzle wraps the D1 error, so the chain has to be walked.
 */
export function isUniqueViolation(err: unknown, column: string): boolean {
  for (let current: unknown = err; current instanceof Error; current = current.cause) {
    if (current.message.includes(`UNIQUE constraint failed: ${column}`)) {
      return true
    }
  }
  return false
}
