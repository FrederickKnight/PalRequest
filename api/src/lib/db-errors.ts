/**
 * Whether `err`, or any error in its `cause` chain, has `text` in its message. Drizzle wraps the D1
 * error, so the chain has to be walked.
 */
export function errorMentions(err: unknown, text: string): boolean {
  for (let current: unknown = err; current instanceof Error; current = current.cause) {
    if (current.message.includes(text)) {
      return true
    }
  }
  return false
}

/** Whether `err` is SQLite rejecting a duplicate in `column`, written as `table.column`. */
export function isUniqueViolation(err: unknown, column: string): boolean {
  return errorMentions(err, `UNIQUE constraint failed: ${column}`)
}
