import type { ReactNode } from 'react'
import type { PalRequest } from '../lib/requests'

const statusLabel: Record<PalRequest['status'], string> = {
  pending: 'Pending',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

/** One request: Pal portrait and name, passives, gender, note and status; `actions` go below. */
export function RequestSummary({
  request,
  showOwner = false,
  actions,
}: {
  request: PalRequest
  showOwner?: boolean
  actions?: ReactNode
}) {
  const { pal } = request
  return (
    <li className="flex gap-3 border-t border-gray-300 py-3">
      <img src={`/img/pals/${pal.codename}`} alt="" width={48} height={48} />
      <div className="space-y-1">
        <p>
          <strong>{pal.name}</strong> - {statusLabel[request.status]}
          {showOwner && ` - ${request.user.username}`}
        </p>
        <p className="text-sm">
          {request.passives.length > 0
            ? request.passives.map((passive) => `${passive.name} (${passive.rank})`).join(', ')
            : 'No passives'}
          {' - '}
          Gender: {request.gender}
        </p>
        {request.note && <p className="text-sm">Note: {request.note}</p>}
        <p className="text-sm">Requested {request.createdAt.slice(0, 10)}</p>
        {actions && <div className="flex gap-3">{actions}</div>}
      </div>
    </li>
  )
}
