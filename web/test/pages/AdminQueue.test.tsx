import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { PalRequest } from '../../src/lib/requests'
import { AdminQueue } from '../../src/pages/AdminQueue'
import { apiError, json, stubApi } from '../helpers/fetch'
import { palRequest } from '../helpers/requests'

const bob = { id: 'u2', username: 'bob' }

const buttonsOf = (item: HTMLElement) =>
  within(item)
    .queryAllByRole('button')
    .map((button) => button.textContent)

describe('AdminQueue', () => {
  it('lists every request with its owner and the moves each status allows', async () => {
    stubApi({
      'GET /api/v1/admin/requests': () =>
        json([
          palRequest({ id: 'a', status: 'pending' }),
          palRequest({ id: 'b', status: 'in_progress', user: bob }),
          palRequest({ id: 'c', status: 'completed' }),
          palRequest({ id: 'd', status: 'cancelled' }),
        ]),
    })

    render(<AdminQueue />)

    expect(screen.getByRole('status')).toHaveTextContent('Loading...')
    expect(await screen.findByText('4 shown, 2 unfinished.')).toBeInTheDocument()
    const items = screen.getAllByRole('listitem')
    expect(items[1]).toHaveTextContent('In progress - bob')
    expect(items.map(buttonsOf)).toEqual([
      ['Start', 'Cancel'],
      ['Complete', 'Back to pending', 'Cancel'],
      ['Reopen'],
      ['Reopen'],
    ])
  })

  it('filters by status on the API and by user in the page', async () => {
    const fetchMock = stubApi({
      'GET /api/v1/admin/requests': () =>
        json([palRequest({ id: 'a' }), palRequest({ id: 'b', user: bob })]),
      'GET /api/v1/admin/requests?status=pending': () => json([palRequest({ id: 'a' })]),
    })
    const user = userEvent.setup()
    render(<AdminQueue />)
    await screen.findByText('2 shown, 2 unfinished.')

    await user.selectOptions(screen.getByLabelText('User'), 'bob')
    expect(screen.getByText('1 shown, 1 unfinished.')).toBeInTheDocument()
    expect(screen.getByRole('listitem')).toHaveTextContent('bob')

    await user.selectOptions(screen.getByLabelText('User'), 'All')
    await user.selectOptions(screen.getByLabelText('Status'), 'pending')
    expect(await screen.findByText('1 shown, 1 unfinished.')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/v1/admin/requests?status=pending', undefined)
  })

  it('moves a request with one click and reloads the list', async () => {
    let list: PalRequest[] = [palRequest({ id: 'a' })]
    const fetchMock = stubApi({
      'GET /api/v1/admin/requests': () => json(list),
      'POST /api/v1/admin/requests/a/status': () => {
        list = [palRequest({ id: 'a', status: 'in_progress' })]
        return json(list[0])
      },
    })
    render(<AdminQueue />)

    await userEvent.click(await screen.findByRole('button', { name: 'Start' }))

    expect(await screen.findByRole('button', { name: 'Complete' })).toBeInTheDocument()
    expect(fetchMock.mock.calls[1]?.[1]?.body).toBe('{"status":"in_progress"}')
  })

  it('says when nothing matches', async () => {
    stubApi({ 'GET /api/v1/admin/requests': () => json([]) })

    render(<AdminQueue />)

    expect(await screen.findByText('No requests.')).toBeInTheDocument()
  })

  it('shows the error of a failed call', async () => {
    stubApi({ 'GET /api/v1/admin/requests': () => apiError(403, 'forbidden', 'Admins only') })

    render(<AdminQueue />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Admins only')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
