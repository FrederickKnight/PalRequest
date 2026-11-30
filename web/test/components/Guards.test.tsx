import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { RequireAdmin, RequireGuest, RequireUser } from '../../src/components/Guards'
import type { SessionState } from '../../src/session/session'
import { admin, fakeSession, friend, Here, ready, renderRoutes } from '../helpers/session'

const routes = [
  { element: <RequireUser />, children: [{ path: '/', element: <Here name="home" /> }] },
  {
    element: <RequireUser />,
    children: [
      { element: <RequireAdmin />, children: [{ path: '/admin', element: <Here name="admin" /> }] },
    ],
  },
  { element: <RequireGuest />, children: [{ path: '/login', element: <Here name="login" /> }] },
  { path: '/setup', element: <Here name="setup" /> },
]

const at = (path: string, state: SessionState) => renderRoutes(routes, path, fakeSession(state))

describe('RequireUser', () => {
  it('shows a loading status while the session loads', () => {
    at('/', { status: 'loading' })
    expect(screen.getByRole('status')).toHaveTextContent('Loading...')
  })

  it('says the server could not be reached', () => {
    at('/', { status: 'error' })
    expect(screen.getByRole('status')).toHaveTextContent('Could not reach the server')
  })

  it('sends a visitor to /setup while the admin is missing', () => {
    at('/', ready(null, true))
    expect(screen.getByText('at setup')).toBeInTheDocument()
  })

  it('sends a visitor to /login once setup is done', () => {
    at('/', ready(null))
    expect(screen.getByText('at login')).toBeInTheDocument()
  })

  it('renders the page for a signed-in user', () => {
    at('/', ready(friend))
    expect(screen.getByText('at home')).toBeInTheDocument()
  })
})

describe('RequireAdmin', () => {
  it('renders the page for an admin', () => {
    at('/admin', ready(admin))
    expect(screen.getByText('at admin')).toBeInTheDocument()
  })

  it('sends a friend home', () => {
    at('/admin', ready(friend))
    expect(screen.getByText('at home')).toBeInTheDocument()
  })

  it('sends home when used without a ready session', () => {
    renderRoutes(
      [
        {
          path: '/admin',
          element: <RequireAdmin />,
          children: [{ index: true, element: <Here name="admin" /> }],
        },
        { path: '/', element: <Here name="home" /> },
      ],
      '/admin',
      fakeSession({ status: 'loading' }),
    )
    expect(screen.getByText('at home')).toBeInTheDocument()
  })
})

describe('RequireGuest', () => {
  it('shows a loading status while the session loads', () => {
    at('/login', { status: 'loading' })
    expect(screen.getByRole('status')).toHaveTextContent('Loading...')
  })

  it('renders the page for a visitor', () => {
    at('/login', ready(null))
    expect(screen.getByText('at login')).toBeInTheDocument()
  })

  it('sends a signed-in user home', () => {
    at('/login', ready(friend))
    expect(screen.getByText('at home')).toBeInTheDocument()
  })
})
