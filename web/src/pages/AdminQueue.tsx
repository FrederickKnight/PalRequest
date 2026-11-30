import { useCallback, useEffect, useState } from 'react'
import { RequestSummary } from '../components/RequestSummary'
import { ErrorMessage, Title } from '../components/ui'
import { errorText } from '../lib/api'
import {
  isActive,
  listAllRequests,
  setRequestStatus,
  statuses,
  type PalRequest,
  type RequestStatus,
} from '../lib/requests'

/** The one-click moves the admin has for a request in each status. */
function moves(status: RequestStatus): { label: string; to: RequestStatus }[] {
  switch (status) {
    case 'pending':
      return [
        { label: 'Start', to: 'in_progress' },
        { label: 'Cancel', to: 'cancelled' },
      ]
    case 'in_progress':
      return [
        { label: 'Complete', to: 'completed' },
        { label: 'Back to pending', to: 'pending' },
        { label: 'Cancel', to: 'cancelled' },
      ]
    case 'completed':
    case 'cancelled':
      return [{ label: 'Reopen', to: 'pending' }]
  }
}

/** Admin queue: every request, filterable by status and user, with one-click status changes. */
export function AdminQueue() {
  const [status, setStatus] = useState<RequestStatus | ''>('')
  const [userId, setUserId] = useState('')
  const [list, setList] = useState<PalRequest[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const run = useCallback(
    async (action: () => Promise<unknown>) => {
      setError(null)
      try {
        await action()
        setList(await listAllRequests(status || undefined))
      } catch (err) {
        setError(errorText(err))
      }
    },
    [status],
  )

  useEffect(() => {
    void run(() => Promise.resolve())
  }, [run])

  // Los usuarios del filtro salen de la lista cargada: no hace falta otro endpoint.
  const users = [...new Map((list ?? []).map((r) => [r.user.id, r.user.username])).entries()]
  const shown = (list ?? []).filter((r) => !userId || r.user.id === userId)
  const activeCount = shown.filter((r) => isActive(r.status)).length

  return (
    <section className="space-y-4">
      <Title>Request queue</Title>
      <div className="flex gap-4">
        <label>
          Status{' '}
          <select
            className="border border-gray-400 px-2 py-1"
            value={status}
            onChange={(e) => setStatus(e.target.value as RequestStatus | '')}
          >
            <option value="">All</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label>
          User{' '}
          <select
            className="border border-gray-400 px-2 py-1"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
          >
            <option value="">All</option>
            {users.map(([id, username]) => (
              <option key={id} value={id}>
                {username}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ErrorMessage message={error} />
      {list === null ? (
        !error && <p role="status">Loading...</p>
      ) : shown.length === 0 ? (
        <p>No requests.</p>
      ) : (
        <>
          <p>
            {shown.length} shown, {activeCount} unfinished.
          </p>
          <ul>
            {shown.map((request) => (
              <RequestSummary
                key={request.id}
                request={request}
                showOwner
                actions={moves(request.status).map((move) => (
                  <button
                    key={move.to}
                    type="button"
                    className="underline"
                    onClick={() => void run(() => setRequestStatus(request.id, move.to))}
                  >
                    {move.label}
                  </button>
                ))}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
