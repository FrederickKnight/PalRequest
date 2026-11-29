/** Current time as epoch milliseconds, the format dates are stored in D1. */
export function nowMs(): number {
  return Date.now()
}

/** Epoch milliseconds to the ISO 8601 UTC string exposed by the API. */
export function toIso(ms: number): string {
  return new Date(ms).toISOString()
}
