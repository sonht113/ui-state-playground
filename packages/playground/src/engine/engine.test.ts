import { readFileSync } from 'node:fs'
import { parseScenario } from '@ui-state-playground/contracts'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createEngine, type ApiEndpoint } from './engine.ts'

const ORIGIN = 'https://app.test'
const endpoints: Record<string, ApiEndpoint> = {
  'users.list': { method: 'GET', path: '/api/users' },
  'users.detail': { method: 'GET', path: '/api/users/:id' },
  'users.me': { method: 'GET', path: '/api/users/me' },
  'users.delete': { method: 'DELETE', path: '/api/users/:id' },
  'stats.total': { method: 'GET', path: '/api/stats/total' },
}
const sample = JSON.parse(readFileSync('docs/delete-retry.v1.json', 'utf8'))

function start(input: unknown = sample, custom = endpoints) {
  const result = parseScenario(input, endpoints)
  if (!result.ok) throw new Error(JSON.stringify(result.errors))
  const engine = createEngine({ origin: ORIGIN, endpoints: custom }, result.scenario)
  const send = (method: string, path: string, signal?: AbortSignal) => {
    const reply = engine.handle({ method, url: new URL(path, ORIGIN).href, signal })
    // Some tests look at the failure only after advancing the clock.
    reply.catch(() => {})
    return reply
  }
  return {
    ...engine,
    send,
    list: async () => ((await send('GET', '/api/users')).body as { id: number }[]).map((u) => u.id),
    remove: async (signal?: AbortSignal) => {
      const reply = send('DELETE', '/api/users/42', signal)
      await vi.runAllTimersAsync()
      return reply
    },
  }
}
const withRules = (...rules: object[]) => ({ ...sample, rules: [...sample.rules, ...rules] })
const exhausted = { status: 501, body: { code: 'MOCK_EXHAUSTED' } }
const unhandled = { status: 501, body: { code: 'MOCK_UNHANDLED' } }

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

test('GET, DELETE 500, GET, DELETE 204, GET, then no turns left', async () => {
  const { list, remove, getLog } = start()
  expect(await list()).toEqual([7, 42])
  expect(await remove()).toEqual({ status: 500, body: { code: 'DELETE_FAILED' } })
  expect(await list()).toEqual([7, 42])
  expect(await remove()).toEqual({ status: 204 })
  expect(await list()).toEqual([7])
  expect(await remove()).toEqual(exhausted)
  expect(await list()).toEqual([7])
  expect(getLog().map(({ endpoint, turn, status }) => [endpoint, turn, status])).toEqual([
    ['users.list', 1, 200],
    ['users.delete', 1, 500],
    ['users.list', 2, 200],
    ['users.delete', 2, 204],
    ['users.list', 3, 200],
    ['users.delete', 3, 501],
    ['users.list', 4, 200],
  ])
})

test('every reset starts again from two people and a 500', async () => {
  const { list, remove, reset, getLog } = start()
  for (let run = 0; run < 5; run++) {
    expect(await list()).toEqual([7, 42])
    expect((await remove()).status).toBe(500)
    expect((await remove()).status).toBe(204)
    reset()
    expect(getLog()).toEqual([])
  }
})

test('waits for the delay and removes the row only when the 204 is delivered', async () => {
  const { send, list, remove } = start()
  await remove()
  const second = send('DELETE', '/api/users/42')
  await vi.advanceTimersByTimeAsync(99)
  expect(await list()).toEqual([7, 42])
  await vi.advanceTimersByTimeAsync(1)
  expect((await second).status).toBe(204)
  expect(await list()).toEqual([7])
})

test('requests sent together take turns in order, even when a later one answers first', async () => {
  const { send } = start()
  const answered: number[] = []
  const track = async (reply: Promise<{ status: number }>) => answered.push((await reply).status)
  const both = [track(send('DELETE', '/api/users/42')), track(send('DELETE', '/api/users/42'))]
  await vi.runAllTimersAsync()
  await Promise.all(both)
  // The first request got the 500 and its longer delay.
  expect(answered).toEqual([204, 500])
})

test('a cancelled request uses its turn but does not remove the row', async () => {
  const { send, list, remove, getLog } = start()
  await remove()
  const controller = new AbortController()
  const cancelled = send('DELETE', '/api/users/42', controller.signal)
  controller.abort()
  await expect(cancelled).rejects.toThrow()
  await vi.runAllTimersAsync()
  expect(await list()).toEqual([7, 42])
  expect(await remove()).toEqual(exhausted)
  expect(getLog()[1]).toMatchObject({ turn: 2, status: null, outcome: 'cancelled' })
})

test('reset cancels waiting requests, which cannot touch the new session', async () => {
  const { send, list, remove, reset, getLog } = start()
  await remove()
  const old = send('DELETE', '/api/users/42')
  reset()
  await expect(old).rejects.toThrow('chạy lại')
  await vi.runAllTimersAsync()
  expect(getLog()).toEqual([])
  expect(await list()).toEqual([7, 42])
  expect((await remove()).status).toBe(500)
})

test('two engines built from one scenario do not share data', async () => {
  const result = parseScenario(sample, endpoints)
  if (!result.ok) throw new Error('invalid sample')
  const before = structuredClone(result.scenario)
  const [a, b] = [start(result.scenario), start(result.scenario)]
  await a.remove()
  await a.remove()
  expect(await a.list()).toEqual([7])
  expect(await b.list()).toEqual([7, 42])
  expect((await b.remove()).status).toBe(500)
  // What gets exported later must still be the original rows.
  expect(result.scenario).toEqual(before)
})

test('changing a reply does not change later replies', async () => {
  const { send, list } = start()
  const { body } = await send('GET', '/api/users')
  ;(body as unknown[]).length = 0
  expect(await list()).toEqual([7, 42])
})

test('serves several endpoints with their own turns', async () => {
  const { send, remove } = start(
    withRules(
      {
        endpoint: 'stats.total',
        responses: [{ status: 200, body: { total: 2 } }, { status: 503 }],
        afterLast: 'repeatLast',
      },
      {
        endpoint: 'users.detail',
        params: { id: '7' },
        responses: [{ status: 200, body: { id: 7 } }],
        afterLast: 'repeatLast',
      },
      { endpoint: 'users.me', responses: [{ status: 403 }], afterLast: 'repeatLast' },
    ),
  )
  expect(await send('GET', '/api/stats/total')).toEqual({ status: 200, body: { total: 2 } })
  expect((await remove()).status).toBe(500)
  expect(await send('GET', '/api/stats/total')).toEqual({ status: 503 })
  expect(await send('GET', '/api/stats/total')).toEqual({ status: 503 })
  expect(await send('GET', '/api/users/7')).toEqual({ status: 200, body: { id: 7 } })
  // The fixed path wins over `/api/users/:id`.
  expect(await send('GET', '/api/users/me')).toEqual({ status: 403 })
})

test('lets the app shape fixture rows, and answers 404 when none fits', async () => {
  const { send, remove, getLog, countRows } = start(
    withRules({
      endpoint: 'users.detail',
      responses: [{ status: 200, fixture: 'users' }],
      afterLast: 'repeatLast',
    }),
    {
      ...endpoints,
      'users.list': {
        method: 'GET',
        path: '/api/users',
        respond: (rows, { url }) => ({ total: rows.length, page: url.searchParams.get('page') }),
      },
      'users.detail': {
        method: 'GET',
        path: '/api/users/:id',
        respond: (rows, { params }) => rows.find((row) => String(row.id) === params.id),
      },
    },
  )
  expect(await send('GET', '/api/users?page=2')).toEqual({
    status: 200,
    body: { total: 2, page: '2' },
  })
  expect((await send('GET', '/api/users/42')).body).toEqual({ id: 42, name: 'Lan Hương' })
  await remove()
  await remove()
  expect(await send('GET', '/api/users/42')).toEqual({ status: 404, body: { code: 'NOT_FOUND' } })
  expect(getLog().at(-1)).toMatchObject({ status: 404, outcome: 'answered' })
  expect(countRows()).toEqual({ users: 1 })
})

test.each([
  ['PUT', '/api/users'],
  ['GET', '/api/users/'],
  ['GET', '/api/users/7'],
  ['GET', '/api/unknown'],
  ['DELETE', '/api/users/7'],
  ['DELETE', '/api/users/%E0%A4%A'],
  ['GET', 'https://other.test/api/users'],
])('blocks %s %s without using a turn', async (method, path) => {
  const { send, remove, getLog } = start()
  expect(await send(method, path)).toEqual(unhandled)
  expect(getLog()).toMatchObject([{ turn: null, status: 501, outcome: 'blocked' }])
  expect(JSON.stringify(getLog())).not.toContain('/')
  expect((await remove()).status).toBe(500)
})

test('keeps the log short', async () => {
  const { list, getLog } = start()
  for (let i = 0; i < 205; i++) await list()
  expect(getLog()).toHaveLength(200)
  expect(getLog().at(-1)?.turn).toBe(205)
})
