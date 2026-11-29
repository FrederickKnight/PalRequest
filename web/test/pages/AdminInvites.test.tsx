import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Invite } from '../../src/lib/accounts'
import { AdminInvites } from '../../src/pages/AdminInvites'
import { apiError, json, stubApi } from '../helpers/fetch'

const pending: Invite = {
  id: 'p'.repeat(64),
  status: 'pending',
  usedBy: null,
  usedAt: null,
  expiresAt: '2026-12-06T10:00:00.000Z',
  createdAt: '2026-11-29T10:00:00.000Z',
}
const used: Invite = {
  ...pending,
  id: 'u'.repeat(64),
  status: 'used',
  usedBy: 'bob',
  usedAt: '2026-11-30T10:00:00.000Z',
}

describe('AdminInvites', () => {
  it('loads and lists the invites, with a revoke button only for pending ones', async () => {
    stubApi({ 'GET /api/v1/admin/invites': () => json([pending, used]) })

    render(<AdminInvites />)

    expect(screen.getByRole('status')).toHaveTextContent('Loading...')
    const rows = await screen.findAllByRole('row')
    expect(rows).toHaveLength(3)
    expect(rows[1]).toHaveTextContent('2026-11-29pending-2026-12-06Revoke')
    expect(rows[2]).toHaveTextContent('2026-11-29usedbob2026-12-06')
    expect(within(rows[2] as HTMLElement).queryByRole('button')).not.toBeInTheDocument()
  })

  it('says when there are no invites yet', async () => {
    stubApi({ 'GET /api/v1/admin/invites': () => json([]) })

    render(<AdminInvites />)

    expect(await screen.findByText('No invites yet.')).toBeInTheDocument()
  })

  it('creates an invite, shows its link once and copies it', async () => {
    const created = { id: pending.id, token: 'tok123', expiresAt: pending.expiresAt }
    let list: Invite[] = []
    stubApi({
      'GET /api/v1/admin/invites': () => json(list),
      'POST /api/v1/admin/invites': () => {
        list = [pending]
        return json(created, 201)
      },
    })
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    render(<AdminInvites />)
    await screen.findByText('No invites yet.')

    await user.click(screen.getByRole('button', { name: 'New invite link' }))

    const link = `${window.location.origin}/register?invite=tok123`
    expect(await screen.findByLabelText('Invite link')).toHaveValue(link)
    expect(screen.getByText(/expires on 2026-12-06/)).toBeInTheDocument()
    expect(await screen.findAllByRole('row')).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Copy link' }))

    expect(writeText).toHaveBeenCalledWith(link)
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument()
  })

  it('asks to copy by hand when the clipboard refuses', async () => {
    stubApi({
      'GET /api/v1/admin/invites': () => json([]),
      'POST /api/v1/admin/invites': () =>
        json({ id: pending.id, token: 'tok123', expiresAt: pending.expiresAt }, 201),
    })
    const user = userEvent.setup()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))
    render(<AdminInvites />)
    await user.click(await screen.findByRole('button', { name: 'New invite link' }))

    await user.click(await screen.findByRole('button', { name: 'Copy link' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('copy it by hand')
  })

  it('revokes a pending invite and reloads the list', async () => {
    let list = [pending]
    const fetchMock = stubApi({
      'GET /api/v1/admin/invites': () => json(list),
      [`DELETE /api/v1/admin/invites/${pending.id}`]: () => {
        list = []
        return new Response(null, { status: 204 })
      },
    })
    render(<AdminInvites />)

    await userEvent.click(await screen.findByRole('button', { name: 'Revoke' }))

    expect(await screen.findByText('No invites yet.')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/v1/admin/invites/${pending.id}`,
      expect.objectContaining({ method: 'DELETE' }),
    )
  })

  it('shows the error of a failed call', async () => {
    stubApi({ 'GET /api/v1/admin/invites': () => apiError(403, 'forbidden', 'Admins only') })

    render(<AdminInvites />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Admins only')
  })
})
