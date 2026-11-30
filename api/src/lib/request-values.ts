// Aquí y no en models/ ni schemas/: los dos los necesitan y ninguna de esas capas puede importar a la otra.

export const requestStatuses = ['pending', 'in_progress', 'completed', 'cancelled'] as const

/** Where a request stands (D23). */
export type RequestStatus = (typeof requestStatuses)[number]

/** Statuses that count against the per-user limit. */
export const activeStatuses: readonly RequestStatus[] = ['pending', 'in_progress']

/** Most unfinished requests a user can have at once. */
// Repetido en los triggers de migrations/0003_add_active_limit_triggers.sql: cambiarlo exige una
// migración nueva que los recree.
export const ACTIVE_LIMIT = 5

export const genders = ['male', 'female', 'any'] as const

/** Gender the friend wants for the bred Pal. */
export type Gender = (typeof genders)[number]
