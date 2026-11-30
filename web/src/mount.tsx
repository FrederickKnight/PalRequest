import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { routes } from './router'
import { SessionProvider } from './session/SessionProvider'

/** Renders the SPA with the browser router into `container`, failing loudly when it is missing. */
export function mount(container: HTMLElement | null) {
  if (!container) {
    throw new Error('Missing #root element in index.html')
  }
  createRoot(container).render(
    <StrictMode>
      <SessionProvider>
        <RouterProvider router={createBrowserRouter(routes)} />
      </SessionProvider>
    </StrictMode>,
  )
}
