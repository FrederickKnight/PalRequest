import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { PalRequest } from '../../src/lib/requests'
import { RequestForm } from '../../src/pages/RequestForm'
import { apiError, json, stubApi } from '../helpers/fetch'
import { fakeSession, friend, Here, ready, renderRoutes } from '../helpers/session'
import { allPassives, cattiva, lamball, legend, mine, palRequest } from '../helpers/requests'

function renderForm(path: string, requests: PalRequest[] = [], extra = {}) {
  const fetchMock = stubApi({
    'GET /api/v1/catalog/pals': () => json([cattiva, lamball]),
    'GET /api/v1/catalog/passives': () => json(allPassives),
    'GET /api/v1/requests/mine': () => json(mine(requests)),
    ...extra,
  })
  renderRoutes(
    [
      { path: '/requests/new', element: <RequestForm /> },
      { path: '/requests/:id/edit', element: <RequestForm /> },
      { path: '/', element: <Here name="home" /> },
    ],
    path,
    fakeSession(ready(friend)),
  )
  return fetchMock
}

const bodyOf = (fetchMock: ReturnType<typeof stubApi>, index: number) =>
  JSON.parse(fetchMock.mock.calls[index]?.[1]?.body as string) as unknown

describe('RequestForm, new request', () => {
  // delay: null y un test por comportamiento: con la cobertura activa, una sola historia larga de
  // clics y tecleos pasaba de los 5 s de timeout de Vitest.
  it('searches and picks a Pal, sets gender and note, then sends the request and goes home', async () => {
    const fetchMock = renderForm('/requests/new', [], {
      'POST /api/v1/requests': () => json(palRequest(), 201),
    })
    const user = userEvent.setup({ delay: null })

    expect(screen.getByRole('status')).toHaveTextContent('Loading...')
    const send = await screen.findByRole('button', { name: 'Send request' })
    expect(send).toBeDisabled()
    await user.type(screen.getByLabelText('Search Pal'), 'lam')
    expect(screen.queryByRole('button', { name: 'Cattiva' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Lamball' }))
    expect(screen.getByText('Selected: Lamball')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lamball' })).toHaveAttribute('aria-pressed', 'true')
    await user.selectOptions(screen.getByLabelText('Gender'), 'male')
    await user.type(screen.getByLabelText('Note (optional)'), 'Hi')
    await user.click(send)

    expect(await screen.findByText('at home')).toBeInTheDocument()
    expect(bodyOf(fetchMock, 3)).toEqual({
      palCodename: 'lamball',
      passiveIds: [],
      gender: 'male',
      note: 'Hi',
    })
  })

  it('takes up to 4 passives and sends them in the order picked', async () => {
    const fetchMock = renderForm('/requests/new', [], {
      'POST /api/v1/requests': () => json(palRequest(), 201),
    })
    const user = userEvent.setup({ delay: null })
    await user.click(await screen.findByRole('button', { name: 'Lamball' }))

    for (const name of ['Swift', 'Legend', 'Nimble', 'Runner']) {
      await user.click(screen.getByRole('button', { name: `Add ${name}` }))
    }
    expect(screen.getByText('Passives (4/4)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add Lucky' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Remove Nimble' }))
    await user.type(screen.getByLabelText('Search passive'), 'luc')
    await user.click(screen.getByRole('button', { name: 'Add Lucky' }))
    await user.click(screen.getByRole('button', { name: 'Send request' }))

    expect(await screen.findByText('at home')).toBeInTheDocument()
    expect(bodyOf(fetchMock, 3)).toMatchObject({
      passiveIds: ['Swift', 'Legend', 'Runner', 'Lucky'],
    })
  })

  it('shows why the API refused the request', async () => {
    renderForm('/requests/new', [], {
      'POST /api/v1/requests': () =>
        apiError(409, 'active_limit_reached', 'You already have 5 unfinished requests'),
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Cattiva' }))

    await user.click(screen.getByRole('button', { name: 'Send request' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('5 unfinished requests')
  })

  it('does not offer the form at the limit', async () => {
    renderForm(
      '/requests/new',
      ['a', 'b', 'c', 'd', 'e'].map((id) => palRequest({ id })),
    )

    expect(await screen.findByText(/You already have 5 unfinished requests/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to my requests' })).toHaveAttribute('href', '/')
    expect(screen.queryByRole('button', { name: 'Send request' })).not.toBeInTheDocument()
  })

  it('shows the error of a failed load', async () => {
    stubApi({ 'GET /api/v1/catalog/pals': () => apiError(500, 'internal_error', 'Server broke') })
    renderRoutes(
      [{ path: '/requests/new', element: <RequestForm /> }],
      '/requests/new',
      fakeSession(ready(friend)),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(/Server broke|Could not reach/)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})

describe('RequestForm, editing', () => {
  it('starts from the request and saves the changes', async () => {
    const editing = palRequest({ id: 'r1', gender: 'female', note: 'old' })
    const fetchMock = renderForm('/requests/r1/edit', [editing], {
      'PUT /api/v1/requests/r1': () => json(editing),
    })
    const user = userEvent.setup()

    expect(await screen.findByRole('heading', { name: 'Edit request' })).toBeInTheDocument()
    expect(screen.getByText('Selected: Lamball')).toBeInTheDocument()
    expect(screen.getByText('Passives (2/4)')).toBeInTheDocument()
    expect(screen.getByLabelText('Gender')).toHaveValue('female')
    expect(screen.getByLabelText('Note (optional)')).toHaveValue('old')
    await user.click(screen.getByRole('button', { name: 'Remove Swift' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('at home')).toBeInTheDocument()
    expect(bodyOf(fetchMock, 3)).toEqual({
      palCodename: 'lamball',
      passiveIds: [legend.id],
      gender: 'female',
      note: 'old',
    })
  })

  it('shows a passive that left the catalog by its id, so it can be removed', async () => {
    const gone = { id: 'Old', name: 'Old', description: '', rank: 1 }
    renderForm('/requests/r1/edit', [palRequest({ id: 'r1', passives: [gone] })])

    expect(await screen.findByText(/^Old/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Remove Old' }))
    expect(screen.getByText('Passives (0/4)')).toBeInTheDocument()
  })

  it('refuses to edit a request the admin already started, or an unknown one', async () => {
    renderForm('/requests/r1/edit', [palRequest({ id: 'r1', status: 'in_progress' })])

    expect(await screen.findByText(/cannot be edited any more/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument()
  })

  it('refuses an id that is not one of my requests', async () => {
    renderForm('/requests/nope/edit', [palRequest({ id: 'r1' })])

    expect(await screen.findByText(/cannot be edited any more/)).toBeInTheDocument()
  })
})
