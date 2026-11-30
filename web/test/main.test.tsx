import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { apiError, json, stubApi } from './helpers/fetch'

describe('main entry', () => {
  it('mounts the SPA into #root of index.html', async () => {
    stubApi({
      'GET /api/v1/me': () => apiError(401, 'unauthenticated'),
      'GET /api/v1/setup': () => json({ needed: false }),
    })
    document.body.innerHTML = '<div id="root"></div>'

    // Import dinámico: el módulo monta la app al cargarse y #root tiene que existir antes.
    await import('../src/main')

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })
})
