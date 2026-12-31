import { expect, test } from 'vitest'
import type { AppConfig } from './config.ts'
import { createSession, type Saved } from './session.ts'

const ORIGIN = 'https://app.test'
const scenario = (id: string, response: object = { status: 200, body: id }) => ({
  version: 1,
  id,
  name: id,
  fixtures: {},
  rules: [{ endpoint: 'users.list', responses: [response], afterLast: 'repeatLast' }],
})

function start(change: Partial<AppConfig> = {}, saved?: Saved) {
  return createSession(
    {
      api: {
        prefix: '/api/',
        endpoints: { 'users.list': { method: 'GET', path: '/api/users' } },
      },
      scenarios: [scenario('first'), scenario('second')],
      refresh: async () => {},
      ...change,
    },
    ORIGIN,
    saved,
  )
}
const get = (session: ReturnType<typeof start>, path = '/api/users') =>
  session.handle({ method: 'GET', url: ORIGIN + path })

test('starts with the first scenario and tells Claude no paths', async () => {
  const session = start()
  expect(await get(session)).toEqual({ status: 200, body: 'first' })
  expect(session.registry()).toEqual({
    endpoints: [{ alias: 'users.list', method: 'GET' }],
    presets: [
      { id: 'first', name: 'first' },
      { id: 'second', name: 'second' },
    ],
  })
})

test.each<[string, Partial<AppConfig>]>([
  ['cùng id "a"', { scenarios: [scenario('a'), scenario('a')] }],
  [
    'Kịch bản thứ 2 không hợp lệ. rules[0].responses[0].status: Phải từ 200.',
    { scenarios: [scenario('a'), scenario('b', { status: 1 })] },
  ],
  [
    'nằm ngoài /v2/',
    { api: { prefix: '/v2/', endpoints: { a: { method: 'GET', path: '/api' } } } },
  ],
])('refuses to start: %s', (message, change) => {
  expect(() => start(change)).toThrow(message)
})

test('says applied only when the screen received something from the scenario', async () => {
  const session = start({ refresh: () => get(session) })
  expect(await session.apply('second')).toBe('applied')
  expect(session.store.getState()).toMatchObject({ scenario: { id: 'second' }, applying: false })

  expect(await start().apply('second')).toBe('applied_unused')
  const other = start({ refresh: () => get(other, '/api/other').then(() => Promise.reject()) })
  expect(await other.apply('second')).toBe('applied_unused')
  expect(await start({ refresh: () => Promise.reject() }).apply('second')).toBe('failed')
})

test('a scenario that answers with an error still counts as applied', async () => {
  const session = start({
    scenarios: [scenario('first'), scenario('broken', { status: 500 })],
    refresh: async () => {
      if ((await get(session)).status === 500) throw new Error('HTTP 500')
    },
  })
  expect(await session.apply('broken')).toBe('applied')
})

test('choosing again while loading cancels old requests and the last choice wins', async () => {
  const session = start({
    scenarios: [scenario('first'), scenario('slow', { status: 200, delayMs: 5000 })],
    refresh: () => get(session),
  })
  const slow = session.apply('slow')
  const waiting = get(session)
  const first = session.apply('first')
  await expect(waiting).rejects.toThrow('chạy lại')
  expect(await slow).toBe('replaced')
  expect(await first).toBe('applied')
  expect(session.store.getState()).toMatchObject({ scenario: { id: 'first' }, applying: false })
})

test('starts with the remembered scenario, or the first one when it is gone', async () => {
  expect(await get(start({}, { scenarioId: 'second' }))).toMatchObject({ body: 'second' })
  expect(await get(start({}, { scenarioId: 'deleted' }))).toMatchObject({ body: 'first' })
})

test('publishes the log of the running scenario only', async () => {
  const session = start({
    scenarios: [scenario('slow', { status: 200, delayMs: 50 }), scenario('b')],
  })
  const entries = () => session.store.getState().log.map(({ id, status }) => [id, status])
  const old = get(session)
  await session.apply('b')
  await expect(old).rejects.toThrow()
  expect(entries()).toEqual([])
  await get(session)
  await get(session, '/api/other')
  expect(entries()).toEqual([
    [1, 200],
    [2, 501],
  ])
})

test('runs the copy this tab remembers, also when the list changes', async () => {
  const [draft] = start({ scenarios: [scenario('mine')] }).presets
  const session = start({}, { scenarioId: 'second', running: draft })
  expect(await get(session)).toMatchObject({ body: 'mine' })
  session.setDrafts([{ ...draft, name: 'Changed elsewhere' }])
  expect(session.registry().presets.at(-1)).toEqual({ id: 'mine', name: 'Changed elsewhere' })
  expect(session.store.getState().scenario).toBe(draft)

  // A new name does not start the turns again.
  session.rename('Renamed')
  expect(session.store.getState()).toMatchObject({ scenario: { name: 'Renamed' }, applying: false })
  expect(session.store.getState().log).toHaveLength(1)
})

test('a scenario that is being tried is gone once another one runs', async () => {
  const session = start()
  const [made] = start({ scenarios: [scenario('made')] }).presets
  await session.tryOut(made)
  expect(await get(session)).toMatchObject({ body: 'made' })
  expect(session.store.getState()).toMatchObject({ isTrial: true, drafts: [] })
  // Running it again keeps it, and Claude is told what runs.
  await session.apply('made')
  expect(session.store.getState().isTrial).toBe(true)
  expect(session.registry().presets.map(({ id }) => id)).toEqual(['first', 'second', 'made'])

  await session.apply('second')
  expect(session.store.getState().isTrial).toBe(false)
  expect(session.find('made')).toBeUndefined()
})

test('trying one that is in the list runs that one, and never takes the id of another', async () => {
  const session = start()
  const [first] = session.presets
  await session.tryOut(structuredClone(first))
  expect(session.store.getState()).toMatchObject({ scenario: { id: 'first' }, isTrial: false })
  await session.tryOut({ ...first, name: 'other' })
  expect(session.store.getState()).toMatchObject({ scenario: { id: 'first-2' }, isTrial: true })
})

test('after a reload the tab is still trying the same one', async () => {
  const [made] = start({ scenarios: [scenario('made')] }).presets
  const session = start({}, { running: made, isTrial: true })
  expect(await get(session)).toMatchObject({ body: 'made' })
  expect(session.store.getState()).toMatchObject({ isTrial: true, drafts: [] })
})
