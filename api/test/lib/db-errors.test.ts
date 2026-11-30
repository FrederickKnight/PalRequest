import { describe, expect, it } from 'vitest'
import { errorMentions, isUniqueViolation } from '../../src/lib/db-errors'
import { db, resetAccounts, seedUser } from '../helpers/accounts'
import { users } from '../../src/models'

describe('isUniqueViolation()', () => {
  it('recognises a duplicate rejected by D1 through Drizzle', async () => {
    await resetAccounts()
    const user = await seedUser('alice')

    const err = await db()
      .insert(users)
      .values({ ...user, id: 'other-id' })
      .catch((e: unknown) => e)

    expect(isUniqueViolation(err, 'users.username_key')).toBe(true)
    expect(isUniqueViolation(err, 'users.invite_id')).toBe(false)
  })

  it('walks the cause chain', () => {
    const err = new Error('Failed query', {
      cause: new Error('D1_ERROR: UNIQUE constraint failed: users.invite_id: SQLITE_CONSTRAINT'),
    })

    expect(isUniqueViolation(err, 'users.invite_id')).toBe(true)
  })

  it('is false for anything that is not an error', () => {
    expect(isUniqueViolation('UNIQUE constraint failed: users.invite_id', 'users.invite_id')).toBe(
      false,
    )
  })
})

describe('errorMentions()', () => {
  it('finds a text anywhere in the cause chain', () => {
    const err = new Error('Failed query', { cause: new Error('D1_ERROR: active_limit_reached') })

    expect(errorMentions(err, 'active_limit_reached')).toBe(true)
    expect(errorMentions(err, 'something else')).toBe(false)
  })
})
