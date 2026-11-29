import { describe, expect, it } from 'vitest'
import { deployEnv } from '../../src/lib/env'

describe('deployEnv()', () => {
  it.each(['local', 'staging', 'production'])('accepts %s', (target) => {
    expect(deployEnv({ DEPLOY_ENV: target })).toBe(target)
  })

  it('throws on an unknown deploy target', () => {
    expect(() => deployEnv({ DEPLOY_ENV: 'dev' })).toThrow('Unknown DEPLOY_ENV: dev')
  })
})
