import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, ErrorMessage, Field, Title } from '../components/ui'
import { useSubmit } from '../components/useSubmit'
import { login } from '../lib/accounts'
import { useSession } from '../session/session'

/** Sign-in form. */
export function Login() {
  const { signedIn } = useSession()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const { busy, error, onSubmit } = useSubmit(async () => {
    signedIn(await login({ username, password }))
    await navigate('/')
  })

  return (
    <section>
      <Title>Log in</Title>
      <form onSubmit={onSubmit} className="space-y-3">
        <Field
          label="Username"
          autoComplete="username"
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <ErrorMessage message={error} />
        <Button type="submit" disabled={busy}>
          Log in
        </Button>
      </form>
      <p className="mt-4 text-sm">No account? Ask the admin for an invite link.</p>
    </section>
  )
}
