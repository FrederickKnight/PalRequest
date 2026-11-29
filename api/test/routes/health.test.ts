import { exports } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { createApp } from '../../src/app'
import { testEnv } from '../env'

describe('GET /health', () => {
  it('shortens a full commit SHA to its first 8 characters', async () => {
    const sha = '0123456789abcdef0123456789abcdef01234567'
    const res = await createApp().request('/health', {}, { ...testEnv, VERSION: sha })

    expect(await res.json()).toMatchObject({ version: '01234567' })
  })

  it('returns 200 with the version and deploy target, through the Worker entry', async () => {
    const res = await exports.default.fetch('http://localhost/health')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'ok', version: 'test', deployEnv: 'local' })
  })

  it('is not served under /api/v1', async () => {
    const res = await exports.default.fetch('http://localhost/api/v1/health')

    expect(res.status).toBe(404)
  })
})
