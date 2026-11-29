import { useEffect, useState } from 'react'
import { Title } from '../components/ui'
import { getHealth, type Health } from '../lib/api'
import { useSession } from '../session/session'

type ApiStatus = { state: 'loading' } | { state: 'up'; health: Health } | { state: 'down' }

function describe(status: ApiStatus): string {
  switch (status.state) {
    case 'loading':
      return 'Checking the API...'
    case 'up':
      return `API up - ${status.health.deployEnv} ${status.health.version}`
    case 'down':
      return 'API unreachable'
  }
}

/** Landing page of a signed-in user, plus whether the API answers. */
export function Home() {
  const { state } = useSession()
  const [status, setStatus] = useState<ApiStatus>({ state: 'loading' })

  useEffect(() => {
    void getHealth().then(
      (health) => setStatus({ state: 'up', health }),
      () => setStatus({ state: 'down' }),
    )
  }, [])

  return (
    <section className="space-y-2">
      <Title>PalRequest</Title>
      {state.status === 'ready' && state.user && <p>Hi, {state.user.username}.</p>}
      <p>Ask for the Pals you want bred on our Palworld server.</p>
      <p role="status" className="text-sm">
        {describe(status)}
      </p>
    </section>
  )
}
