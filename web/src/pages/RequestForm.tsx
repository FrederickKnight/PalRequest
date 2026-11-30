import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Button, ErrorMessage, Field, Title } from '../components/ui'
import { useSubmit } from '../components/useSubmit'
import { errorText } from '../lib/api'
import {
  createRequest,
  getMyRequests,
  getPals,
  getPassives,
  MAX_PASSIVES,
  updateRequest,
  type Gender,
  type Pal,
  type PalRequest,
  type Passive,
  type RequestInput,
} from '../lib/requests'

// Cuántas coincidencias se listan: con 288 Pals, la lista completa no ayuda a elegir.
const MAX_MATCHES = 12

const matches = <T extends { name: string }>(items: T[], query: string) =>
  items
    .filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase()))
    .slice(0, MAX_MATCHES)

type Loaded = {
  pals: Pal[]
  passives: Passive[]
  /** The request being edited, or `null` for a new one. */
  editing: PalRequest | null
  /** Why the form cannot be used (limit reached, request no longer editable), if so. */
  blocked: string | null
}

async function load(id: string | undefined): Promise<Loaded> {
  const [pals, passives, mine] = await Promise.all([getPals(), getPassives(), getMyRequests()])
  if (!id) {
    const blocked =
      mine.active >= mine.limit
        ? `You already have ${mine.limit} unfinished requests. Wait until one is completed.`
        : null
    return { pals, passives, editing: null, blocked }
  }
  const editing = mine.requests.find((request) => request.id === id) ?? null
  const blocked = editing?.status === 'pending' ? null : 'This request cannot be edited any more.'
  return { pals, passives, editing, blocked }
}

function Form({ loaded }: { loaded: Loaded }) {
  const navigate = useNavigate()
  const { editing } = loaded
  const [palCodename, setPalCodename] = useState(editing?.pal.codename ?? '')
  const [passiveIds, setPassiveIds] = useState(editing?.passives.map((p) => p.id) ?? [])
  const [gender, setGender] = useState<Gender>(editing?.gender ?? 'any')
  const [note, setNote] = useState(editing?.note ?? '')
  const [palQuery, setPalQuery] = useState('')
  const [passiveQuery, setPassiveQuery] = useState('')

  const pal = loaded.pals.find((p) => p.codename === palCodename)
  const chosen = passiveIds.map((id) => loaded.passives.find((p) => p.id === id))
  const full = passiveIds.length >= MAX_PASSIVES

  const { busy, error, onSubmit } = useSubmit(async () => {
    const input: RequestInput = { palCodename, passiveIds, gender, note }
    await (editing ? updateRequest(editing.id, input) : createRequest(input))
    await navigate('/')
  })

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <fieldset className="space-y-2">
        <legend className="font-bold">Pal</legend>
        <p>Selected: {pal ? pal.name : 'none'}</p>
        <Field label="Search Pal" value={palQuery} onChange={(e) => setPalQuery(e.target.value)} />
        <ul className="flex flex-wrap gap-2">
          {matches(loaded.pals, palQuery).map((option) => (
            <li key={option.codename}>
              <button
                type="button"
                aria-pressed={option.codename === palCodename}
                // Borde de 2 px siempre: al seleccionar solo cambia el color, sin mover el resto.
                className="flex items-center gap-1 border-2 border-gray-300 px-2 py-1 aria-pressed:border-black aria-pressed:bg-gray-200 aria-pressed:font-bold"
                onClick={() => setPalCodename(option.codename)}
              >
                <img src={`/img/pals/${option.codename}`} alt="" width={32} height={32} />
                {option.name}
              </button>
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="font-bold">
          Passives ({passiveIds.length}/{MAX_PASSIVES})
        </legend>
        {chosen.length > 0 && (
          <ul className="space-y-1">
            {chosen.map((passive, i) => (
              <li key={passiveIds[i]}>
                {passive ? `${passive.name} (rank ${passive.rank})` : passiveIds[i]}{' '}
                <button
                  type="button"
                  className="underline"
                  aria-label={`Remove ${passive?.name ?? passiveIds[i]}`}
                  onClick={() => setPassiveIds(passiveIds.filter((_, j) => j !== i))}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        <Field
          label="Search passive"
          value={passiveQuery}
          onChange={(e) => setPassiveQuery(e.target.value)}
        />
        <ul className="space-y-1">
          {matches(
            loaded.passives.filter((p) => !passiveIds.includes(p.id)),
            passiveQuery,
          ).map((option) => (
            <li key={option.id}>
              <button
                type="button"
                className="underline disabled:no-underline disabled:opacity-50"
                disabled={full}
                aria-label={`Add ${option.name}`}
                onClick={() => setPassiveIds([...passiveIds, option.id])}
              >
                Add
              </button>{' '}
              {option.name} (rank {option.rank}): {option.description}
            </li>
          ))}
        </ul>
      </fieldset>

      <label className="block">
        <span className="block font-bold">Gender</span>
        <select
          className="border border-gray-400 px-2 py-1"
          value={gender}
          onChange={(e) => setGender(e.target.value as Gender)}
        >
          <option value="any">Any</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
        </select>
      </label>

      <label className="block">
        <span className="block font-bold">Note (optional)</span>
        <textarea
          className="w-full max-w-md border border-gray-400 px-2 py-1"
          maxLength={500}
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>

      <ErrorMessage message={error} />
      <Button type="submit" disabled={busy || !pal}>
        {editing ? 'Save changes' : 'Send request'}
      </Button>
    </form>
  )
}

/** New request (`/requests/new`) or edit of a pending one (`/requests/:id/edit`). */
export function RequestForm() {
  const { id } = useParams()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void load(id).then(setLoaded, (err: unknown) => setError(errorText(err)))
  }, [id])

  return (
    <section className="space-y-4">
      <Title>{id ? 'Edit request' : 'New request'}</Title>
      <ErrorMessage message={error} />
      {!loaded ? (
        !error && <p role="status">Loading...</p>
      ) : loaded.blocked ? (
        <p>
          {loaded.blocked}{' '}
          <Link to="/" className="underline">
            Back to my requests
          </Link>
        </p>
      ) : (
        <Form loaded={loaded} />
      )}
    </section>
  )
}
