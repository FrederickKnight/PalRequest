import { describe, expect, it } from 'vitest'
import {
  cancelRequest,
  createRequest,
  getMyRequests,
  getPals,
  getPassives,
  isActive,
  listAllRequests,
  setRequestStatus,
  statuses,
  updateRequest,
} from '../../src/lib/requests'
import { json, stubApi } from '../helpers/fetch'

const input = { palCodename: 'lamball', passiveIds: ['Legend'], gender: 'any' as const, note: '' }

describe('request calls', () => {
  it.each([
    ['getPals', () => getPals(), 'GET /api/v1/catalog/pals'],
    ['getPassives', () => getPassives(), 'GET /api/v1/catalog/passives'],
    ['getMyRequests', () => getMyRequests(), 'GET /api/v1/requests/mine'],
    ['createRequest', () => createRequest(input), 'POST /api/v1/requests'],
    ['updateRequest', () => updateRequest('r1', input), 'PUT /api/v1/requests/r1'],
    ['cancelRequest', () => cancelRequest('r1'), 'POST /api/v1/requests/r1/cancel'],
    ['listAllRequests', () => listAllRequests(), 'GET /api/v1/admin/requests'],
    [
      'listAllRequests with a status',
      () => listAllRequests('in_progress'),
      'GET /api/v1/admin/requests?status=in_progress',
    ],
    [
      'setRequestStatus',
      () => setRequestStatus('r1', 'completed'),
      'POST /api/v1/admin/requests/r1/status',
    ],
  ])('%s calls %s', async (_name, call, route) => {
    const fetchMock = stubApi({ [route]: () => json({}) })

    await call()

    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('sends the new status as the body', async () => {
    const fetchMock = stubApi({ 'POST /api/v1/admin/requests/r1/status': () => json({}) })

    await setRequestStatus('r1', 'completed')

    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe('{"status":"completed"}')
  })
})

describe('isActive', () => {
  it('is true only for unfinished statuses', () => {
    expect(statuses.map(isActive)).toEqual([true, true, false, false])
  })
})
