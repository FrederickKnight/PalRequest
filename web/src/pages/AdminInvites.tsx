import { useCallback, useEffect, useState } from 'react'
import { Button, ErrorMessage, Title } from '../components/ui'
import { errorText } from '../lib/api'
import {
  createInvite,
  inviteLink,
  listInvites,
  revokeInvite,
  type CreatedInvite,
  type Invite,
} from '../lib/accounts'

const day = (iso: string) => iso.slice(0, 10)

/** Admin page: create invite links, see who used them and revoke unused ones. */
export function AdminInvites() {
  const [invites, setInvites] = useState<Invite[] | null>(null)
  const [created, setCreated] = useState<CreatedInvite | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = useCallback(async (action: () => Promise<void>) => {
    setError(null)
    try {
      await action()
      setInvites(await listInvites())
    } catch (err) {
      setError(errorText(err))
    }
  }, [])

  useEffect(() => {
    void run(() => Promise.resolve())
  }, [run])

  const onCreate = () =>
    void run(async () => {
      setCopied(false)
      setCreated(await createInvite())
    })

  const onRevoke = (id: string) =>
    void run(async () => {
      await revokeInvite(id)
    })

  const onCopy = (link: string) =>
    void navigator.clipboard.writeText(link).then(
      () => setCopied(true),
      () => setError('Could not copy; select the link and copy it by hand'),
    )

  return (
    <section className="space-y-4">
      <Title>Invites</Title>
      <Button type="button" onClick={onCreate}>
        New invite link
      </Button>
      {created && (
        <div className="space-y-2 border border-gray-400 p-3">
          <p>Send this link to a friend. It works once and expires on {day(created.expiresAt)}.</p>
          <p>It is shown only now.</p>
          <input
            readOnly
            aria-label="Invite link"
            className="w-full border border-gray-400 px-2 py-1"
            value={inviteLink(created.token)}
          />
          <Button type="button" onClick={() => onCopy(inviteLink(created.token))}>
            {copied ? 'Copied' : 'Copy link'}
          </Button>
        </div>
      )}
      <ErrorMessage message={error} />
      {invites === null ? (
        <p role="status">Loading...</p>
      ) : invites.length === 0 ? (
        <p>No invites yet.</p>
      ) : (
        <table className="w-full text-left">
          <thead>
            <tr>
              <th>Created</th>
              <th>Status</th>
              <th>Used by</th>
              <th>Expires</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {invites.map((invite) => (
              <tr key={invite.id} className="border-t border-gray-300">
                <td>{day(invite.createdAt)}</td>
                <td>{invite.status}</td>
                <td>{invite.usedBy ?? '-'}</td>
                <td>{day(invite.expiresAt)}</td>
                <td>
                  {invite.status === 'pending' && (
                    <button type="button" className="underline" onClick={() => onRevoke(invite.id)}>
                      Revoke
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
