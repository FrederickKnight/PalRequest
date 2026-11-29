import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { Button, ErrorMessage, Field, Title } from '../components/ui'
import { useSubmit } from '../components/useSubmit'
import { setup } from '../lib/accounts'
import { useSession } from '../session/session'

/** One-time form that creates the first admin, unlocked by the `SETUP_TOKEN` secret. */
export function Setup() {
  const { state, signedIn } = useSession()
  const navigate = useNavigate()
  const [setupToken, setSetupToken] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const { busy, error, onSubmit } = useSubmit(async () => {
    signedIn(await setup({ setupToken, username, password }))
    await navigate('/')
  })

  // RequireGuest deja la sesión lista; si el admin ya existe, esta página no tiene nada que hacer.
  if (state.status === 'ready' && !state.setupNeeded) {
    return <Navigate to="/login" replace />
  }

  return (
    <section>
      <Title>Create the admin account</Title>
      <form onSubmit={onSubmit} className="space-y-3">
        <Field
          label="Setup token"
          type="password"
          autoComplete="off"
          required
          value={setupToken}
          onChange={(e) => setSetupToken(e.target.value)}
        />
        <Field
          label="Username (3 to 24 letters, digits, _ or -)"
          autoComplete="username"
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <Field
          label="Password (at least 8 characters)"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <ErrorMessage message={error} />
        <Button type="submit" disabled={busy}>
          Create admin
        </Button>
      </form>
    </section>
  )
}
