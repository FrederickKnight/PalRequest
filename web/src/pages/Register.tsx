import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Button, ErrorMessage, Field, Title } from '../components/ui'
import { useSubmit } from '../components/useSubmit'
import { register } from '../lib/accounts'
import { useSession } from '../session/session'

function RegisterForm({ invite }: { invite: string }) {
  const { signedIn } = useSession()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const { busy, error, onSubmit } = useSubmit(async () => {
    signedIn(await register({ invite, username, password }))
    await navigate('/')
  })

  return (
    <form onSubmit={onSubmit} className="space-y-3">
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
        Create account
      </Button>
    </form>
  )
}

/** Sign-up page, reached through an invite link (`/register?invite=<token>`). */
export function Register() {
  const [params] = useSearchParams()
  const invite = params.get('invite')

  return (
    <section>
      <Title>Create an account</Title>
      {invite ? (
        <RegisterForm invite={invite} />
      ) : (
        <>
          <p>You need an invite link from the admin to create an account.</p>
          <Link to="/login" className="underline">
            Log in instead
          </Link>
        </>
      )}
    </section>
  )
}
