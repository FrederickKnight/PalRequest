import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Setup } from '../../src/pages/Setup'
import { apiError, json, stubApi } from '../helpers/fetch'
import { admin, fakeSession, ready, renderPage } from '../helpers/session'

async function fillAndSubmit() {
  await userEvent.type(screen.getByLabelText('Setup token'), 'the-secret')
  await userEvent.type(screen.getByLabelText(/^Username/), 'Boss')
  await userEvent.type(screen.getByLabelText(/^Password/), 'secret123')
  await userEvent.click(screen.getByRole('button', { name: 'Create admin' }))
}

describe('Setup', () => {
  it('creates the admin with the setup token and goes home', async () => {
    const fetchMock = stubApi({ 'POST /api/v1/setup': () => json(admin, 201) })
    const { session } = renderPage(<Setup />, '/setup', fakeSession(ready(null, true)))

    await fillAndSubmit()

    expect(await screen.findByText('at home')).toBeInTheDocument()
    expect(session.signedIn).toHaveBeenCalledWith(admin)
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(
      '{"setupToken":"the-secret","username":"Boss","password":"secret123"}',
    )
  })

  it('shows a wrong setup token', async () => {
    stubApi({
      'POST /api/v1/setup': () => apiError(403, 'setup_token_invalid', 'Wrong setup token'),
    })
    renderPage(<Setup />, '/setup', fakeSession(ready(null, true)))

    await fillAndSubmit()

    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong setup token')
  })

  it('sends to the login page once the admin exists', () => {
    renderPage(<Setup />, '/setup', fakeSession(ready(null)))

    expect(screen.getByText('at login')).toBeInTheDocument()
  })

  it('shows the form while the session is not ready yet', () => {
    renderPage(<Setup />, '/setup', fakeSession({ status: 'loading' }))

    expect(screen.getByRole('button', { name: 'Create admin' })).toBeInTheDocument()
  })
})
