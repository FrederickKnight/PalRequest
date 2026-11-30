import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { PalRequest } from '../../src/lib/requests'
import { MyRequests } from '../../src/pages/MyRequests'
import { apiError, json, stubApi } from '../helpers/fetch'
import { mine, palRequest } from '../helpers/requests'

const renderPage = () =>
  render(
    <MemoryRouter>
      <MyRequests />
    </MemoryRouter>,
  )

describe('MyRequests', () => {
  it('lists my requests with the active count, edit only while pending and cancel while active', async () => {
    stubApi({
      'GET /api/v1/requests/mine': () =>
        json(
          mine([
            palRequest({ id: 'a', status: 'pending' }),
            palRequest({ id: 'b', status: 'in_progress' }),
            palRequest({ id: 'c', status: 'completed' }),
          ]),
        ),
    })

    renderPage()

    expect(screen.getByRole('status')).toHaveTextContent('Loading...')
    expect(await screen.findByText(/2\/5 active/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'New request' })).toHaveAttribute(
      'href',
      '/requests/new',
    )
    const [pending, started, done] = screen.getAllByRole('listitem') as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ]
    expect(within(pending).getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      '/requests/a/edit',
    )
    expect(within(pending).getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    expect(within(started).queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument()
    expect(within(started).getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    expect(within(done).queryByRole('button')).not.toBeInTheDocument()
  })

  it('says when there are no requests yet', async () => {
    stubApi({ 'GET /api/v1/requests/mine': () => json(mine([])) })

    renderPage()

    expect(await screen.findByText('No requests yet.')).toBeInTheDocument()
  })

  it('hides the new request link at the limit', async () => {
    const five = ['a', 'b', 'c', 'd', 'e'].map((id) => palRequest({ id }))
    stubApi({ 'GET /api/v1/requests/mine': () => json(mine(five)) })

    renderPage()

    expect(await screen.findByText(/Wait until one is completed/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'New request' })).not.toBeInTheDocument()
  })

  it('cancels a request and reloads the list', async () => {
    let list: PalRequest[] = [palRequest({ id: 'a' })]
    stubApi({
      'GET /api/v1/requests/mine': () => json(mine(list)),
      'POST /api/v1/requests/a/cancel': () => {
        list = [palRequest({ id: 'a', status: 'cancelled' })]
        return json(list[0])
      },
    })
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))

    expect(await screen.findByText(/0\/5 active/)).toBeInTheDocument()
    expect(screen.getByRole('listitem')).toHaveTextContent('Cancelled')
  })

  it('shows the error of a failed load', async () => {
    stubApi({ 'GET /api/v1/requests/mine': () => apiError(500, 'internal_error', 'Server broke') })

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Server broke')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
