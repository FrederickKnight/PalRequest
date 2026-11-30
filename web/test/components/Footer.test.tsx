import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Footer } from '../../src/components/Footer'

describe('Footer', () => {
  it('shows the attribution required by the data license, linking to PalSphere', () => {
    render(<Footer />)

    expect(screen.getByRole('contentinfo')).toHaveTextContent(
      'Data and images: PalSphere (palsphere.app). Palworld (c) Pocketpair. Unofficial fan site, not affiliated.',
    )
    expect(screen.getByRole('link', { name: 'PalSphere (palsphere.app)' })).toHaveAttribute(
      'href',
      'https://palsphere.app',
    )
  })
})
