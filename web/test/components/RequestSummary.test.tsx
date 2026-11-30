import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { RequestSummary } from '../../src/components/RequestSummary'
import { palRequest } from '../helpers/requests'

const renderSummary = (node: ReactNode) => render(<ul>{node}</ul>)

describe('RequestSummary', () => {
  it('shows the Pal, status, passives with their rank, gender, note and date', () => {
    renderSummary(<RequestSummary request={palRequest({ status: 'in_progress' })} />)

    const item = screen.getByRole('listitem')
    expect(item).toHaveTextContent('Lamball - In progress')
    expect(item).toHaveTextContent('Legend (5), Swift (3) - Gender: female')
    expect(item).toHaveTextContent('Note: For the base')
    expect(item).toHaveTextContent('Requested 2026-11-29')
    expect(item).not.toHaveTextContent('alice')
    expect(screen.getByRole('presentation')).toHaveAttribute('src', '/img/pals/lamball')
  })

  it('says when there are no passives and leaves out an empty note', () => {
    renderSummary(<RequestSummary request={palRequest({ passives: [], note: '' })} />)

    expect(screen.getByRole('listitem')).toHaveTextContent('No passives')
    expect(screen.getByRole('listitem')).not.toHaveTextContent('Note:')
  })

  it('shows the owner and the actions when asked to', () => {
    renderSummary(
      <RequestSummary
        request={palRequest({ status: 'completed' })}
        showOwner
        actions={<button type="button">Reopen</button>}
      />,
    )

    expect(screen.getByRole('listitem')).toHaveTextContent('Lamball - Completed - alice')
    expect(screen.getByRole('button', { name: 'Reopen' })).toBeInTheDocument()
  })

  it('labels a cancelled request', () => {
    renderSummary(<RequestSummary request={palRequest({ status: 'cancelled' })} />)

    expect(screen.getByRole('listitem')).toHaveTextContent('Lamball - Cancelled')
  })
})
