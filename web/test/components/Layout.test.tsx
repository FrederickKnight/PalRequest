import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Layout } from '../../src/components/Layout'
import type { SessionState } from '../../src/session/session'
import { admin, fakeSession, friend, Here, ready, renderRoutes } from '../helpers/session'

const renderLayout = (state: SessionState) =>
  renderRoutes(
    [
      { path: '/', element: <Layout />, children: [{ index: true, element: <p>Routed page</p> }] },
      { path: '/login', element: <Here name="login" /> },
    ],
    '/',
    fakeSession(state),
  )

describe('Layout', () => {
  it('frames the routed page between the header link home and the footer', () => {
    renderLayout({ status: 'loading' })

    expect(screen.getByRole('link', { name: 'PalRequest' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('main')).toHaveTextContent('Routed page')
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('shows no user menu to a visitor', () => {
    renderLayout(ready(null))

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('shows a friend their requests links, name and log out, without the admin links', () => {
    renderLayout(ready(friend))

    expect(screen.getByRole('navigation')).toHaveTextContent('alice')
    expect(screen.getByRole('link', { name: 'My requests' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'New request' })).toHaveAttribute(
      'href',
      '/requests/new',
    )
    expect(screen.queryByRole('link', { name: 'Queue' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Invites' })).not.toBeInTheDocument()
  })

  it('shows an admin the queue and invites links', () => {
    renderLayout(ready(admin))

    expect(screen.getByRole('link', { name: 'Queue' })).toHaveAttribute('href', '/admin/requests')
    expect(screen.getByRole('link', { name: 'Invites' })).toHaveAttribute('href', '/admin/invites')
  })

  it('signs out and goes to the login page', async () => {
    const { session } = renderLayout(ready(friend))

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }))

    expect(session.signOut).toHaveBeenCalledOnce()
    expect(await screen.findByText('at login')).toBeInTheDocument()
  })
})
