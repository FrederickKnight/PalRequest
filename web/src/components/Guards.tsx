import { Navigate, Outlet } from 'react-router'
import { useSession } from '../session/session'

/** Status line shown while the session loads or when the API cannot be reached. */
function SessionStatus({ failed }: { failed: boolean }) {
  return (
    <p role="status">{failed ? 'Could not reach the server. Reload the page.' : 'Loading...'}</p>
  )
}

/**
 * Renders its routes only for a signed-in user: sends everyone else to `/setup` while the first
 * admin is missing, or to `/login`.
 */
export function RequireUser() {
  const { state } = useSession()
  if (state.status !== 'ready') {
    return <SessionStatus failed={state.status === 'error'} />
  }
  if (!state.user) {
    return <Navigate to={state.setupNeeded ? '/setup' : '/login'} replace />
  }
  return <Outlet />
}

/** Inside `RequireUser`: renders its routes only for an admin, sending friends home. */
export function RequireAdmin() {
  const { state } = useSession()
  if (state.status !== 'ready' || state.user?.role !== 'admin') {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}

/** Renders its routes (login, register, setup) only when nobody is signed in, sending users home. */
export function RequireGuest() {
  const { state } = useSession()
  if (state.status !== 'ready') {
    return <SessionStatus failed={state.status === 'error'} />
  }
  if (state.user) {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}
