import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '../src/mount'
import { apiError, json, stubApi } from './helpers/fetch'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('mount', () => {
  it('fails loudly when there is no container', () => {
    expect(() => mount(null)).toThrow('Missing #root element in index.html')
  })

  it('renders the SPA with its session into the container', async () => {
    stubApi({
      'GET /api/v1/me': () => apiError(401, 'unauthenticated'),
      'GET /api/v1/setup': () => json({ needed: false }),
    })
    const container = document.createElement('div')
    document.body.append(container)

    mount(container)

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })
})
