import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Register } from '../../src/pages/Register'
import { apiError, json, stubApi } from '../helpers/fetch'
import { fakeSession, friend, ready, renderPage } from '../helpers/session'

async function fillAndSubmit() {
  await userEvent.type(screen.getByLabelText(/^Username/), 'Bob')
  await userEvent.type(screen.getByLabelText(/^Password/), 'secret123')
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
}

describe('Register', () => {
  it('asks for an invite link when the URL has none', () => {
    renderPage(<Register />, '/register', fakeSession(ready(null)))

    expect(screen.getByText(/You need an invite link/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log in instead' })).toHaveAttribute('href', '/login')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('registers with the invite token of the URL and goes home', async () => {
    const fetchMock = stubApi({ 'POST /api/v1/auth/register': () => json(friend, 201) })
    const { session } = renderPage(
      <Register />,
      '/register?invite=tok123',
      fakeSession(ready(null)),
    )

    await fillAndSubmit()

    expect(await screen.findByText('at home')).toBeInTheDocument()
    expect(session.signedIn).toHaveBeenCalledWith(friend)
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(
      '{"invite":"tok123","username":"Bob","password":"secret123"}',
    )
  })

  it('shows why the registration failed', async () => {
    stubApi({
      'POST /api/v1/auth/register': () =>
        apiError(400, 'invite_invalid', 'This invite link is invalid, expired or already used'),
    })
    renderPage(<Register />, '/register?invite=old', fakeSession(ready(null)))

    await fillAndSubmit()

    expect(await screen.findByRole('alert')).toHaveTextContent('This invite link is invalid')
  })
})
