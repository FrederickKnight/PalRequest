import { Link, Outlet, useNavigate } from 'react-router'
import { useSession } from '../session/session'
import { Footer } from './Footer'

function UserMenu() {
  const { state, signOut } = useSession()
  const navigate = useNavigate()
  if (state.status !== 'ready' || !state.user) {
    return null
  }
  const onSignOut = async () => {
    await signOut()
    await navigate('/login')
  }
  return (
    <nav className="flex gap-4">
      <span>{state.user.username}</span>
      {state.user.role === 'admin' && (
        <Link to="/admin/invites" className="underline">
          Invites
        </Link>
      )}
      <button type="button" className="underline" onClick={() => void onSignOut()}>
        Log out
      </button>
    </nav>
  )
}

/** Page frame shared by every route: header with the user menu, the routed page and the footer. */
export function Layout() {
  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col px-4">
      <header className="flex items-center justify-between border-b border-gray-300 py-3">
        <Link to="/" className="font-bold">
          PalRequest
        </Link>
        <UserMenu />
      </header>
      <main className="flex-1 py-6">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
