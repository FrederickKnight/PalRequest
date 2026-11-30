import { describe, expect, it } from 'vitest'
import {
  constantTimeEqual,
  hashPassword,
  PBKDF2_ITERATIONS,
  randomToken,
  sha256Hex,
  verifyPassword,
} from '../../src/lib/crypto'

describe('randomToken()', () => {
  it('returns a different URL-safe token every time, 43 chars for the default 32 bytes', () => {
    const a = randomToken()
    const b = randomToken()

    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(a).not.toBe(b)
  })

  it('scales with the requested bytes', () => {
    expect(randomToken(3)).toMatch(/^[A-Za-z0-9_-]{4}$/)
  })
})

describe('sha256Hex()', () => {
  it('returns the hex SHA-256 of a text', async () => {
    expect(await sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
  })
})

describe('constantTimeEqual()', () => {
  it('is true only for identical strings', () => {
    expect(constantTimeEqual('abc', 'abc')).toBe(true)
    expect(constantTimeEqual('abc', 'abd')).toBe(false)
    expect(constantTimeEqual('abc', 'abcd')).toBe(false)
  })
})

describe('hashPassword() and verifyPassword()', () => {
  it('stores the scheme, the default iterations, a salt and the hash', async () => {
    const stored = await hashPassword('hunter22')

    expect(stored).toMatch(new RegExp(`^pbkdf2\\$sha256\\$${PBKDF2_ITERATIONS}\\$[^$]+\\$[^$]+$`))
  })

  it('salts every hash, so the same password hashes differently', async () => {
    expect(await hashPassword('hunter22', 1)).not.toBe(await hashPassword('hunter22', 1))
  })

  it('accepts the right password and rejects a wrong one', async () => {
    const stored = await hashPassword('hunter22', 1)

    expect(await verifyPassword('hunter22', stored)).toBe(true)
    expect(await verifyPassword('hunter23', stored)).toBe(false)
  })

  it('verifies with the iterations stored in the hash, not the current default', async () => {
    const stored = await hashPassword('hunter22', 2)

    expect(await verifyPassword('hunter22', stored)).toBe(true)
  })

  it.each([
    ['another scheme', 'bcrypt$sha256$1$c2FsdA==$aGFzaA=='],
    ['another digest', 'pbkdf2$sha1$1$c2FsdA==$aGFzaA=='],
    ['no salt', 'pbkdf2$sha256$1$$aGFzaA=='],
    ['no hash', 'pbkdf2$sha256$1$c2FsdA=='],
    ['extra parts', 'pbkdf2$sha256$1$c2FsdA==$aGFzaA==$more'],
    ['non-numeric iterations', 'pbkdf2$sha256$many$c2FsdA==$aGFzaA=='],
    ['zero iterations', 'pbkdf2$sha256$0$c2FsdA==$aGFzaA=='],
    ['more iterations than workerd allows', 'pbkdf2$sha256$100001$c2FsdA==$aGFzaA=='],
    ['a salt that is not base64', 'pbkdf2$sha256$1$not*base64$aGFzaA=='],
  ])('never matches a malformed hash: %s', async (_case, stored) => {
    expect(await verifyPassword('hunter22', stored)).toBe(false)
  })
})
