import type { Db } from '../db/client'

/**
 * Hono environment of the API: the Worker bindings typed by `wrangler types`, plus the per-request
 * Drizzle client set by `createApp()`.
 */
export type AppEnv = { Bindings: Env; Variables: { db: Db } }

export const deployEnvs = ['local', 'staging', 'production'] as const

/** Deploy target the Worker runs on. */
export type DeployEnv = (typeof deployEnvs)[number]

/** Narrows the `DEPLOY_ENV` var, failing loudly on a misconfigured target. */
export function deployEnv(env: Pick<Env, 'DEPLOY_ENV'>): DeployEnv {
  const value = deployEnvs.find((target) => target === env.DEPLOY_ENV)
  if (!value) {
    throw new Error(`Unknown DEPLOY_ENV: ${env.DEPLOY_ENV}`)
  }
  return value
}
