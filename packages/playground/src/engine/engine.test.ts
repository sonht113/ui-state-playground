import { readFileSync } from 'node:fs'
import { parseScenario } from '@ui-state-playground/contracts'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { describeEntry } from '../react/Log.tsx'
import { createEngine, type ApiEndpoint } from './engine.ts'

const ORIGIN = 'https://app.test'
const endpoints: Record<string, ApiEndpoint> = {
  'users.list': { method: 'GET', path: '/api/users' },
  'users.detail': { method: 'GET', path: '/api/users/:id' },
  'users.me': { method: 'GET', path: '/api/users/me' },
  'users.delete': { method: 'DELETE', path: '/api/users/:id' },
  'users.create': { method: 'POST', path: '/api/users' },
  'users.update': { method: 'PUT', path: '/api/users/:id' },
  'stats.total': { method: 'GET', path: '/api/stats/total' },
}
const sample = JSON.parse(readFileSync('docs/delete-retry.v1.json', 'utf8'))

function start(input: unknown = sample, custom = endpoints) {
  const result = parseScenario(input, custom)
  if (!result.ok) throw new Error(JSON.stringify(result.errors))
  const engine = createEngine({ origin: ORIGIN, endpoints: custom }, result.scenario)
  const send = (method: string, path: string, signal?: AbortSignal) => {
    const reply = engine.handle({ method, url: new URL(path, ORIGIN).href, signal })
    // Some tests look at the failure only after advancing the clock.
    reply.catch(() => {})
    return reply
  }
  const write = (method: string, path: string, body?: unknown, signal?: AbortSignal) =>
    engine.handle({
      method,
      url: new URL(path, ORIGIN).href,
      signal,
      readBody: async () => body,
    })
  return {
    ...engine,
    send,
    write,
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
  const answered: unknown[] = []
  const track = async (reply: Promise<{ status: unknown }>) => answered.push((await reply).status)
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

test('the rule that says most about a request answers it, wherever it is in the list', async () => {
  const only = (status: number, limits: object) => ({
    endpoint: 'users.list',
    ...limits,
    responses: [{ status }],
    afterLast: 'repeatLast',
  })
  const { send, remove } = start(
    withRules(
      only(500, { query: { page: '2' } }),
      only(403, { query: { q: '*' } }),
      only(404, { query: { q: 'an' } }),
      only(409, { query: { page: '2', q: '*' } }),
      // The one before it is as good, and was there first.
      only(410, { query: { status: 'locked' } }),
      { ...only(423, {}), endpoint: 'users.delete' },
    ),
  )
  const statusOf = async (query: string) => (await send('GET', `/api/users${query}`)).status
  expect(await statusOf('')).toBe(200)
  expect(await statusOf('?page=1')).toBe(200)
  expect(await statusOf('?page=2')).toBe(500)
  expect(await statusOf('?size=10&page=2')).toBe(500)
  expect(await statusOf('?page=22')).toBe(200)
  expect(await statusOf('?q=')).toBe(200)
  expect(await statusOf('?q=lan')).toBe(403)
  expect(await statusOf('?q=an')).toBe(404)
  expect(await statusOf('?q=an&page=2')).toBe(409)
  expect(await statusOf('?page=2&status=locked')).toBe(500)
  expect(await statusOf('?status=active&status=locked')).toBe(410)
  // The same goes for one row: the sample has a rule for 42.
  expect((await remove()).status).toBe(500)
  expect((await send('DELETE', '/api/users/7')).status).toBe(423)
})

test('each rule counts its own requests', async () => {
  const { send } = start(
    withRules({
      endpoint: 'users.list',
      query: { page: '2' },
      responses: [{ status: 500, untilAction: true }, { status: 204 }],
      afterLast: 'repeatLast',
    }),
  )
  const pages = ['?page=1', '?page=2', '?page=1', '?page=2']
  const got = []
  for (const page of pages) got.push((await send('GET', `/api/users${page}`)).status)
  expect(got).toEqual([200, 500, 200, 500])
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

const users = { fixture: 'users' }
const always = (endpoint: string, response: object, params?: object) => ({
  endpoint,
  ...(params && { params }),
  responses: [response],
  afterLast: 'repeatLast',
})
/** `rows` replaces the two people. */
function startWriting(
  { rows = sample.fixtures.users, ...responses }: { rows?: object[] } & Record<string, unknown>,
  hooks: Record<string, Partial<ApiEndpoint>> = {},
) {
  const { create, update, remove } = {
    create: { status: 201, add: users },
    update: { status: 200, update: users },
    remove: { status: 204, remove: users },
    ...responses,
  } as Record<string, object>
  const custom = Object.fromEntries(
    Object.entries(endpoints).map(([alias, endpoint]) => [alias, { ...endpoint, ...hooks[alias] }]),
  )
  const engine = start(
    {
      ...sample,
      fixtures: { users: rows },
      rules: [
        sample.rules[0],
        always('users.create', create!),
        always('users.update', update!),
        always('users.delete', remove!),
      ],
    },
    custom,
  )
  return engine
}

test('adds, updates and removes rows, and answers with the saved row', async () => {
  const { write, send, list, countRows, reset } = startWriting({})
  expect(await write('POST', '/api/users', { name: 'Thu Hà' })).toEqual({
    status: 201,
    body: { id: 43, name: 'Thu Hà' },
  })
  expect(await write('PUT', '/api/users/43', { id: 7, email: 'ha@test.example' })).toEqual({
    status: 200,
    body: { id: 43, name: 'Thu Hà', email: 'ha@test.example' },
  })
  expect(await list()).toEqual([7, 42, 43])
  expect(await send('DELETE', '/api/users/43')).toEqual({ status: 204 })
  expect(await send('DELETE', '/api/users/7')).toEqual({ status: 204 })
  expect(await list()).toEqual([42])
  // A server does not give an id out twice.
  expect((await write('POST', '/api/users', {})).body).toEqual({ id: 44 })
  reset()
  expect(countRows()).toEqual({ users: 2 })
  expect((await write('POST', '/api/users', {})).body).toEqual({ id: 43 })
})

test('removes a row with a body too, as some servers answer', async () => {
  const body = { success: true }
  const { send, list } = startWriting({ remove: { status: 200, body, remove: users } })
  expect(await send('DELETE', '/api/users/7')).toEqual({ status: 200, body })
  expect(await list()).toEqual([42])
})

test('answers 404 for a row that is not there, and 400 when nothing readable was sent', async () => {
  const { write, send, list, getLog } = startWriting({})
  const missing = { status: 404, body: { code: 'NOT_FOUND' } }
  expect(await write('PUT', '/api/users/9', { name: 'x' })).toEqual(missing)
  expect(await send('DELETE', '/api/users/9')).toEqual(missing)
  for (const body of [undefined, null, 'text', [{}]]) {
    expect(await write('POST', '/api/users', body)).toEqual({
      status: 400,
      body: { code: 'MOCK_UNREADABLE' },
    })
  }
  expect(await list()).toEqual([7, 42])
  expect(
    getLog()
      .slice(0, 3)
      .map(({ status }) => status),
  ).toEqual([404, 404, 400])
})

test.each<[string, object[], unknown, unknown]>([
  ['the first row', [], undefined, 1],
  ['numbers', [{ id: 3 }], undefined, 4],
  ['numbers kept as text', [{ id: '3' }], undefined, '4'],
  ['other text', [{ id: 'ab' }, { id: 'new-1' }], undefined, 'new-2'],
  ['an id made by the app', [{ id: 'ab' }], 'cd', 'cd'],
  ['an id that is taken', [{ id: 3 }], 3, 4],
  ['an empty id', [{ id: 3 }], 0, 4],
])('picks an id: %s', async (_name, rows, id, expected) => {
  const { write } = startWriting({ rows })
  expect((await write('POST', '/api/users', { id })).body).toEqual({ id: expected })
})

test('the app shapes what is kept and what is answered', async () => {
  const joinedAt = new Date(0)
  const { write, send } = startWriting(
    {},
    {
      'users.create': {
        toRow: (input) => ({ joinedAt, ...(input as { user: object }).user }),
        respond: ([row]) => ({ data: row }),
      },
      'users.update': {
        toRow: (_input, { row, params }) => ({ name: `${row?.name} (${params.id})` }),
      },
    },
  )
  const row = { id: 43, name: 'Thu Hà', joinedAt: '1970-01-01T00:00:00.000Z' }
  expect(await write('POST', '/api/users', { user: { name: 'Thu Hà' } })).toEqual({
    status: 201,
    body: { data: row },
  })
  expect((await write('PUT', '/api/users/7')).body).toEqual({ id: 7, name: 'Minh Anh (7)' })
  expect((await send('GET', '/api/users')).body).toHaveLength(3)
})

test.each([
  ['a body', { status: 200, add: users, body: { ok: true } }, { status: 200, body: { ok: true } }],
  ['no content', { status: 204, add: users }, { status: 204 }],
])('answers with %s when the scenario says so', async (_name, create, expected) => {
  const { write, countRows } = startWriting({ create })
  expect(await write('POST', '/api/users', { name: 'x' })).toEqual(expected)
  expect(countRows()).toEqual({ users: 3 })
})

test('a cancelled request adds nothing, and nothing sent ends up in the scenario', async () => {
  const slow = startWriting({ create: { status: 201, delayMs: 100, add: users } })
  const controller = new AbortController()
  const cancelled = slow.write('POST', '/api/users', { name: 'x' }, controller.signal)
  cancelled.catch(() => {})
  await vi.advanceTimersByTimeAsync(50)
  controller.abort()
  await expect(cancelled).rejects.toThrow()
  await vi.runAllTimersAsync()
  expect(slow.countRows()).toEqual({ users: 2 })

  const { write, getLog } = startWriting({})
  await write('POST', '/api/users', { name: 'bi-mat' })
  expect(JSON.stringify(getLog())).not.toContain('bi-mat')
})

test('a lost connection waits, uses a turn and is logged like an answer', async () => {
  const { send, list, getLog } = start({
    ...sample,
    rules: [
      {
        endpoint: 'users.list',
        responses: [
          { status: 'networkError', delayMs: 100 },
          { status: 200, fixture: 'users' },
        ],
        afterLast: 'block',
      },
    ],
  })
  const lost = send('GET', '/api/users')
  await vi.advanceTimersByTimeAsync(99)
  expect(getLog()).toEqual([])
  await vi.advanceTimersByTimeAsync(1)
  expect(await lost).toEqual({ status: 'networkError' })
  expect(getLog()).toMatchObject([{ turn: 1, status: 'networkError', outcome: 'answered' }])
  expect(await list()).toEqual([7, 42])
})

test('only reads what was sent when it is needed', async () => {
  const { handle } = start(withRules(always('users.create', { status: 422 })))
  const readBody = vi.fn(async () => ({}))
  const url = `${ORIGIN}/api/users`
  expect(await handle({ method: 'POST', url, readBody })).toEqual({ status: 422 })
  expect(readBody).not.toHaveBeenCalled()
})

test('a response can stay until the person does something, however often the app asks', async () => {
  const { send, act, reset, getLog } = start({
    ...sample,
    rules: [
      {
        endpoint: 'users.list',
        responses: [
          { status: 500, untilAction: true },
          { status: 403, delayMs: 100, untilAction: true },
          { status: 200, fixture: 'users' },
        ],
        afterLast: 'repeatLast',
      },
    ],
  })
  const status = async () => {
    const reply = send('GET', '/api/users')
    await vi.runAllTimersAsync()
    return (await reply).status
  }
  // What was done before does not count: nobody had seen the error yet.
  act()
  expect(await status()).toBe(500)
  expect(await status()).toBe(500)
  act()
  const slow = send('GET', '/api/users')
  // Impatient, while the answer is still on its way.
  act()
  await vi.runAllTimersAsync()
  expect((await slow).status).toBe(403)
  expect(await status()).toBe(403)
  act()
  expect(await status()).toBe(200)
  expect(await status()).toBe(200)
  // Requests are counted, not responses.
  expect(getLog().map(({ turn }) => turn)).toEqual([1, 2, 3, 4, 5, 6])

  reset()
  expect(await status()).toBe(500)
})

test('two requests at once both get the response that stays', async () => {
  const { send, act } = start({
    ...sample,
    rules: [
      {
        endpoint: 'users.list',
        responses: [
          { status: 500, delayMs: 50, untilAction: true },
          { status: 200, fixture: 'users' },
        ],
        afterLast: 'repeatLast',
      },
    ],
  })
  const both = [send('GET', '/api/users'), send('GET', '/api/users')]
  act()
  const third = send('GET', '/api/users')
  await vi.runAllTimersAsync()
  expect((await Promise.all([...both, third])).map(({ status }) => status)).toEqual([500, 500, 500])
})

/** An API that is answered by code of the app alone. */
const working = (
  handle: ApiEndpoint['handle'],
  endpoint: Partial<ApiEndpoint> = {},
  status = 200,
) =>
  start(
    withRules({
      endpoint: 'users.work',
      responses: [{ status }, { status: 500 }],
      afterLast: 'repeatLast',
    }),
    {
      ...endpoints,
      'users.work': { method: 'POST', path: '/api/work/:id', ...endpoint, handle },
    },
  )

test('code of the app changes several rows and answers from what was sent', async () => {
  const { write, send, list } = working((data, { input, params, url }) => {
    const { ids } = input as { ids: number[] }
    for (const id of ids) data.update('users', id, { name: 'Đã khóa', at: new Date(0) })
    data.add('logs', { ids })
    expect(data.update('users', 99, { name: '' })).toBeUndefined()
    expect(data.remove('users', 99)).toBe(false)
    // A copy, so this changes nothing.
    data.rows<{ name: string }>('users').forEach((row) => (row.name = 'x'))
    return { locked: ids.length, by: params.id, dry: url.searchParams.get('dry'), at: new Date(0) }
  })
  expect(await write('POST', '/api/work/me?dry=1', { ids: [7, 42] })).toEqual({
    status: 200,
    body: { locked: 2, by: 'me', dry: '1', at: '1970-01-01T00:00:00.000Z' },
  })
  const row = { name: 'Đã khóa', at: '1970-01-01T00:00:00.000Z' }
  expect((await send('GET', '/api/users')).body).toEqual([
    { ...row, id: 7 },
    { ...row, id: 42 },
  ])
  // A failure is answered by the scenario, and nothing is done.
  expect(await write('POST', '/api/work/me', { ids: [] })).toEqual({ status: 500 })
  expect(await list()).toEqual([7, 42])
})

test('code of the app reads several lists, finds and removes', async () => {
  const { send, countRows } = working(
    (data, { params }) => {
      const row = data.find<{ id: number; name: string }>('users', params.id ?? '')
      if (row) data.remove('users', row.id)
      return row && [row.name, data.rows('users').length, data.rows('nothing')]
    },
    { method: 'GET' },
  )
  expect(await send('GET', '/api/work/42')).toEqual({ status: 200, body: ['Lan Hương', 1, []] })
  expect(countRows()).toEqual({ users: 1 })
})

test('code of the app that returns nothing', async () => {
  const nothing = () => undefined
  expect(await working(nothing, { method: 'GET' }).send('GET', '/api/work/1')).toEqual({
    status: 404,
    body: { code: 'NOT_FOUND' },
  })
  expect(await working(nothing).write('POST', '/api/work/1')).toEqual({ status: 200 })
  expect(await working(() => ({ ignored: 1 }), {}, 204).write('POST', '/api/work/1')).toEqual({
    status: 204,
  })
})

test('code of the app may answer with a file, or with a status of its own', async () => {
  const csv = () => new Response('a;b', { headers: { 'content-type': 'text/csv' } })
  const { response } = await working(csv, { method: 'GET' }).send('GET', '/api/work/1')
  expect(response?.headers.get('content-type')).toBe('text/csv')
  expect(await response?.text()).toBe('a;b')
  const full = Response.json({ code: 'FULL' }, { status: 409 })
  for (let run = 0; run < 2; run++) {
    const reply = await working(() => full).write('POST', '/api/work/1')
    expect(await reply.response?.json()).toEqual({ code: 'FULL' })
  }
  const refused = working(() => full)
  expect((await refused.write('POST', '/api/work/1')).status).toBe(409)
  expect(refused.getLog()).toMatchObject([{ status: 409, outcome: 'answered' }])
})

test('says so when code of the app fails, instead of leaving the app with a strange 500', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const fail = () => {
    throw new Error('thiếu cột')
  }
  const own = working(fail)
  expect(await own.write('POST', '/api/work/1')).toEqual({
    status: 500,
    body: { code: 'MOCK_CODE_FAILED', message: 'Error: thiếu cột' },
  })
  const [entry] = own.getLog()
  expect(entry).toMatchObject({ endpoint: 'users.work', status: 500, outcome: 'broken' })
  expect(entry && describeEntry(entry)).toBe('500, lỗi trong config')
  const shaping = start(sample, {
    ...endpoints,
    'users.list': { method: 'GET', path: '/api/users', respond: fail },
  })
  expect((await shaping.send('GET', '/api/users')).status).toBe(500)
  expect(shaping.getLog()).toMatchObject([{ outcome: 'broken' }])
  expect(error).toHaveBeenCalledTimes(2)
  error.mockRestore()
})
