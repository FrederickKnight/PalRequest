import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router'
import { vi } from 'vitest'
import type { User } from '../../src/lib/accounts'
import { SessionContext, type Session, type SessionState } from '../../src/session/session'

export const friend: User = { id: 'u1', username: 'alice', role: 'friend' }
export const admin: User = { id: 'u0', username: 'boss', role: 'admin' }

/** A ready session state. */
export const ready = (user: User | null, setupNeeded = false): SessionState => ({
  status: 'ready',
  user,
  setupNeeded,
})

/** A fake session with spied actions. */
export function fakeSession(state: SessionState): Session {
  return { state, signedIn: vi.fn(), signOut: vi.fn(() => Promise.resolve()) }
}

/** Probe page that shows where the router ended up. */
export const Here = ({ name }: { name: string }) => <p>{`at ${name}`}</p>

/**
 * Renders `routes` in a memory router at `path`, inside a fake session. Returns the session so the
 * test can check its actions.
 */
export function renderRoutes(routes: RouteObject[], path: string, session: Session) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <SessionContext value={session}>
      <RouterProvider router={router} />
    </SessionContext>,
  )
  return { session, router }
}

/** Renders one page at `path` with stub routes for the places it can navigate to. */
export function renderPage(page: ReactNode, path: string, session: Session) {
  return renderRoutes(
    [
      { path: path.split('?')[0] ?? path, element: page },
      { path: '/', element: <Here name="home" /> },
      { path: '/login', element: <Here name="login" /> },
    ],
    path,
    session,
  )
}
