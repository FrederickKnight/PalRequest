import { describe, expect, it } from 'vitest'
import { newId } from '../../src/lib/ids'

const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('newId()', () => {
  it('returns a UUIDv7', () => {
    expect(newId()).toMatch(uuidV7)
  })

  it('returns IDs that sort by creation time', () => {
    const ids = Array.from({ length: 50 }, () => newId())

    expect(new Set(ids).size).toBe(ids.length)
    expect([...ids].sort()).toEqual(ids)
  })
})
