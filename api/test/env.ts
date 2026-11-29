import type { D1Migration } from 'cloudflare:test'
import { env } from 'cloudflare:workers'

/** Worker bindings plus the ones only the test config provides. */
export const testEnv = env as Env & { TEST_MIGRATIONS: D1Migration[] }
