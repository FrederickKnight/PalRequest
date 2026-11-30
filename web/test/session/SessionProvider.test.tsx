import { act, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SessionProvider } from '../../src/session/SessionProvider'
import { requireSession, useSession, type Session } from '../../src/session/session'
import { apiError, json, stubApi } from '../helpers/fetch'
import { admin, friend } from '../helpers/session'

let current: Session | null = null

function Probe() {
  current = useSession()
  return <p>{JSON.stringify(current.state)}</p>
}

const renderProvider = () =>
  render(
    <SessionProvider>
      <Probe />
    </SessionProvider>,
  )

describe('SessionProvider', () => {
  it('starts loading, then holds the user and whether setup is needed', async () => {
    stubApi({
      'GET /api/v1/me': () => json(friend),
      'GET /api/v1/setup': () => json({ needed: false }),
    })

    renderProvider()

    expect(screen.getByText('{"status":"loading"}')).toBeInTheDocument()
    expect(
      await screen.findByText(
        JSON.stringify({ status: 'ready', user: friend, setupNeeded: false }),
      ),
    ).toBeInTheDocument()
  })

  it('holds an error state when the API cannot be reached', async () => {
    stubApi({
      'GET /api/v1/me': () => apiError(500, 'internal_error'),
      'GET /api/v1/setup': () => json({ needed: false }),
    })

    renderProvider()

    expect(await screen.findByText('{"status":"error"}')).toBeInTheDocument()
  })

  it('stores a signed-in user and forgets them on sign-out', async () => {
    const fetchMock = stubApi({
      'GET /api/v1/me': () => apiError(401, 'unauthenticated'),
      'GET /api/v1/setup': () => json({ needed: true }),
      'POST /api/v1/auth/logout': () => new Response(null, { status: 204 }),
    })
    renderProvider()
    await screen.findByText(JSON.stringify({ status: 'ready', user: null, setupNeeded: true }))

    act(() => current?.signedIn(admin))
    expect(
      screen.getByText(JSON.stringify({ status: 'ready', user: admin, setupNeeded: false })),
    ).toBeInTheDocument()

    await act(async () => {
      await current?.signOut()
    })
    expect(
      screen.getByText(JSON.stringify({ status: 'ready', user: null, setupNeeded: false })),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/auth/logout', expect.anything())
  })
})

describe('requireSession', () => {
  it('fails loudly without a SessionProvider', () => {
    expect(() => requireSession(null)).toThrow('useSession() must be used inside <SessionProvider>')
  })
})
