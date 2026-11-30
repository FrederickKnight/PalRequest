import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { routes } from '../src/router'
import { SessionProvider } from '../src/session/SessionProvider'
import { apiError, json, stubApi } from './helpers/fetch'
import { admin, friend } from './helpers/session'

// Integración: rutas reales con el SessionProvider real y la API simulada.
function renderAppAt(path: string, me: () => Response, setupNeeded = false) {
  stubApi({
    'GET /api/v1/me': me,
    'GET /api/v1/setup': () => json({ needed: setupNeeded }),
    'GET /api/v1/requests/mine': () => json({ requests: [], active: 0, limit: 5 }),
    'GET /api/v1/admin/requests': () => json([]),
    'GET /api/v1/admin/invites': () => json([]),
  })
  render(
    <SessionProvider>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
    </SessionProvider>,
  )
}

const visitor = () => apiError(401, 'unauthenticated')

describe('routes', () => {
  it('sends a visitor of / to the setup page while the admin is missing', async () => {
    renderAppAt('/', visitor, true)

    expect(
      await screen.findByRole('heading', { name: 'Create the admin account' }),
    ).toBeInTheDocument()
  })

  it('sends a visitor of / to the login page', async () => {
    renderAppAt('/', visitor)

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })

  it('shows the register page to a visitor with an invite link', async () => {
    renderAppAt('/register?invite=tok', visitor)

    expect(await screen.findByRole('button', { name: 'Create account' })).toBeInTheDocument()
  })

  it('shows a signed-in friend their requests', async () => {
    renderAppAt('/', () => json(friend))

    expect(await screen.findByText('No requests yet.')).toBeInTheDocument()
  })

  it('shows the request queue to an admin', async () => {
    renderAppAt('/admin/requests', () => json(admin))

    expect(await screen.findByText('No requests.')).toBeInTheDocument()
  })

  it('shows the invites page to an admin', async () => {
    renderAppAt('/admin/invites', () => json(admin))

    expect(await screen.findByText('No invites yet.')).toBeInTheDocument()
  })

  it('renders the not-found page inside the layout for an unknown path', async () => {
    renderAppAt('/no/such/page', visitor)

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
  })
})
