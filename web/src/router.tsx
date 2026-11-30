import type { RouteObject } from 'react-router'
import { RequireAdmin, RequireGuest, RequireUser } from './components/Guards'
import { Layout } from './components/Layout'
import { AdminInvites } from './pages/AdminInvites'
import { AdminQueue } from './pages/AdminQueue'
import { Login } from './pages/Login'
import { MyRequests } from './pages/MyRequests'
import { NotFound } from './pages/NotFound'
import { Register } from './pages/Register'
import { RequestForm } from './pages/RequestForm'
import { Setup } from './pages/Setup'

/** Every route of the SPA, shared by the browser router and the tests' memory router. */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    children: [
      {
        element: <RequireGuest />,
        children: [
          { path: 'login', element: <Login /> },
          { path: 'register', element: <Register /> },
          { path: 'setup', element: <Setup /> },
        ],
      },
      {
        element: <RequireUser />,
        children: [
          { index: true, element: <MyRequests /> },
          { path: 'requests/new', element: <RequestForm /> },
          { path: 'requests/:id/edit', element: <RequestForm /> },
          {
            element: <RequireAdmin />,
            children: [
              { path: 'admin/requests', element: <AdminQueue /> },
              { path: 'admin/invites', element: <AdminInvites /> },
            ],
          },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
]
