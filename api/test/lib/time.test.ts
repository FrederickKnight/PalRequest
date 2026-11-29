import { afterEach, describe, expect, it, vi } from 'vitest'
import { nowMs, toIso } from '../../src/lib/time'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('time helpers', () => {
  it('nowMs() returns the current epoch milliseconds', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000)

    expect(nowMs()).toBe(1_700_000_000_000)
  })

  it('toIso() formats epoch milliseconds as ISO 8601 UTC', () => {
    expect(toIso(1_700_000_000_123)).toBe('2023-11-14T22:13:20.123Z')
  })

  it('round-trips through toIso and Date.parse', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000)

    expect(Date.parse(toIso(nowMs()))).toBe(1_700_000_000_000)
  })
})
