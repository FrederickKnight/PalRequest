import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { RequestSummary } from '../components/RequestSummary'
import { ErrorMessage, Title } from '../components/ui'
import { errorText } from '../lib/api'
import { cancelRequest, getMyRequests, isActive, type MyRequests as Mine } from '../lib/requests'

/** Home page: my requests with their status, plus edit and cancel while they allow it. */
export function MyRequests() {
  const [mine, setMine] = useState<Mine | null>(null)
  const [error, setError] = useState<string | null>(null)

  const run = useCallback(async (action: () => Promise<unknown>) => {
    setError(null)
    try {
      await action()
      setMine(await getMyRequests())
    } catch (err) {
      setError(errorText(err))
    }
  }, [])

  useEffect(() => {
    void run(() => Promise.resolve())
  }, [run])

  const atLimit = mine !== null && mine.active >= mine.limit

  return (
    <section className="space-y-4">
      <Title>My requests</Title>
      <ErrorMessage message={error} />
      {mine === null ? (
        !error && <p role="status">Loading...</p>
      ) : (
        <>
          <p>
            {mine.active}/{mine.limit} active.{' '}
            {atLimit ? (
              'Wait until one is completed to ask for another.'
            ) : (
              <Link to="/requests/new" className="underline">
                New request
              </Link>
            )}
          </p>
          {mine.requests.length === 0 ? (
            <p>No requests yet.</p>
          ) : (
            <ul>
              {mine.requests.map((request) => (
                <RequestSummary
                  key={request.id}
                  request={request}
                  actions={
                    <>
                      {request.status === 'pending' && (
                        <Link to={`/requests/${request.id}/edit`} className="underline">
                          Edit
                        </Link>
                      )}
                      {isActive(request.status) && (
                        <button
                          type="button"
                          className="underline"
                          onClick={() => void run(() => cancelRequest(request.id))}
                        >
                          Cancel
                        </button>
                      )}
                    </>
                  }
                />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
