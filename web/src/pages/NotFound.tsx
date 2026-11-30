import { Link } from 'react-router'
import { Title } from '../components/ui'

/** Shown for any path the SPA does not know. */
export function NotFound() {
  return (
    <section>
      <Title>Page not found</Title>
      <Link to="/" className="underline">
        Back to the home page
      </Link>
    </section>
  )
}
