import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Login } from '../../src/pages/Login'
import { apiError, json, stubApi } from '../helpers/fetch'
import { fakeSession, friend, ready, renderPage } from '../helpers/session'

async function fillAndSubmit() {
  await userEvent.type(screen.getByLabelText('Username'), 'alice')
  await userEvent.type(screen.getByLabelText('Password'), 'secret123')
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
}

describe('Login', () => {
  it('signs in and goes home', async () => {
    const fetchMock = stubApi({ 'POST /api/v1/auth/login': () => json(friend) })
    const { session } = renderPage(<Login />, '/login', fakeSession(ready(null)))

    await fillAndSubmit()

    expect(await screen.findByText('at home')).toBeInTheDocument()
    expect(session.signedIn).toHaveBeenCalledWith(friend)
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe('{"username":"alice","password":"secret123"}')
  })

  it('shows the API error and stays on the page', async () => {
    stubApi({
      'POST /api/v1/auth/login': () =>
        apiError(401, 'invalid_credentials', 'Wrong username or password'),
    })
    const { session } = renderPage(<Login />, '/login', fakeSession(ready(null)))

    await fillAndSubmit()

    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong username or password')
    expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled()
    expect(session.signedIn).not.toHaveBeenCalled()
  })
})
