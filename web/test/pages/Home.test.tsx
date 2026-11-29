import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Home } from '../../src/pages/Home'
import { SessionContext, type SessionState } from '../../src/session/session'
import { healthBody, stubFetchJson, stubFetchNetworkError } from '../helpers/fetch'
import { fakeSession, friend, ready } from '../helpers/session'

const renderHome = (state: SessionState) =>
  render(
    <SessionContext value={fakeSession(state)}>
      <Home />
    </SessionContext>,
  )

describe('Home', () => {
  it('greets the user, then shows the target and version the API answers with', async () => {
    stubFetchJson(healthBody)

    renderHome(ready(friend))

    expect(screen.getByText('Hi, alice.')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Checking the API...')
    expect(await screen.findByText('API up - local abc12345')).toBeInTheDocument()
  })

  it('greets nobody without a ready session, and says when the API is unreachable', async () => {
    stubFetchNetworkError()

    renderHome({ status: 'loading' })

    expect(screen.queryByText(/^Hi,/)).not.toBeInTheDocument()
    expect(await screen.findByText('API unreachable')).toBeInTheDocument()
  })

  it('greets nobody when the session has no user', () => {
    stubFetchJson(healthBody)

    renderHome(ready(null))

    expect(screen.queryByText(/^Hi,/)).not.toBeInTheDocument()
  })
})
