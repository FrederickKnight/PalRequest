import type { MyRequests, Pal, PalRequest, Passive } from '../../src/lib/requests'

export const lamball: Pal = {
  codename: 'lamball',
  name: 'Lamball',
  paldeckNo: '1',
  element1: 'normal',
  element2: null,
}
export const cattiva: Pal = { ...lamball, codename: 'cattiva', name: 'Cattiva', paldeckNo: '2' }

const passive = (id: string, rank: number): Passive => ({
  id,
  name: id,
  description: `${id} effect`,
  rank,
})
export const legend = passive('Legend', 5)
export const swift = passive('Swift', 3)
export const nimble = passive('Nimble', 1)
export const runner = passive('Runner', 2)
export const lucky = passive('Lucky', 4)
export const allPassives = [legend, lucky, nimble, runner, swift]

/** A request of alice, overridable field by field. */
export const palRequest = (overrides: Partial<PalRequest> = {}): PalRequest => ({
  id: 'r1',
  status: 'pending',
  gender: 'female',
  note: 'For the base',
  pal: lamball,
  passives: [legend, swift],
  user: { id: 'u1', username: 'alice' },
  createdAt: '2026-11-29T10:00:00.000Z',
  updatedAt: '2026-11-29T10:00:00.000Z',
  ...overrides,
})

/** Answer of `GET /requests/mine` for `requests`, counting the active ones. */
export const mine = (requests: PalRequest[], limit = 5): MyRequests => ({
  requests,
  active: requests.filter((r) => r.status === 'pending' || r.status === 'in_progress').length,
  limit,
})
