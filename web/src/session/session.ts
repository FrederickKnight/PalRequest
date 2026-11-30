import { createContext, useContext } from 'react'
import type { User } from '../lib/accounts'

/** Who is signed in, once `/me` and `/setup` have answered. */
export type SessionState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; user: User | null; setupNeeded: boolean }

/** The session plus the actions that change it. */
export type Session = {
  state: SessionState
  /** Stores the user a sign-in, sign-up or setup call returned. */
  signedIn: (user: User) => void
  /** Signs out on the API and forgets the user. */
  signOut: () => Promise<void>
}

export const SessionContext = createContext<Session | null>(null)

/** Narrows the context value, failing loudly when there is no `SessionProvider` above. */
export function requireSession(session: Session | null): Session {
  if (!session) {
    throw new Error('useSession() must be used inside <SessionProvider>')
  }
  return session
}

/** The session of the surrounding `SessionProvider`. */
export function useSession(): Session {
  return requireSession(useContext(SessionContext))
}
