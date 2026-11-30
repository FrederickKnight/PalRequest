import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getMe, getSetupNeeded, logout, type User } from '../lib/accounts'
import { SessionContext, type Session, type SessionState } from './session'

/** Loads who is signed in (and whether setup is pending) once, and shares it with the tree. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' })

  useEffect(() => {
    void Promise.all([getMe(), getSetupNeeded()]).then(
      ([user, setupNeeded]) => setState({ status: 'ready', user, setupNeeded }),
      () => setState({ status: 'error' }),
    )
  }, [])

  const signedIn = useCallback((user: User) => {
    setState({ status: 'ready', user, setupNeeded: false })
  }, [])

  const signOut = useCallback(async () => {
    await logout()
    setState({ status: 'ready', user: null, setupNeeded: false })
  }, [])

  const session = useMemo<Session>(() => ({ state, signedIn, signOut }), [state, signedIn, signOut])

  return <SessionContext value={session}>{children}</SessionContext>
}
