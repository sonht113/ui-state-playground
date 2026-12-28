import { expect, test } from 'vitest'
import type { PlaygroundConfig } from './index.ts'
import { createSession, type Saved } from './session.ts'

const ORIGIN = 'https://app.test'
const scenario = (id: string, response: object = { status: 200, body: id }) => ({
  version: 1,
  id,
  name: id,
  fixtures: {},
  rules: [{ endpoint: 'users.list', responses: [response], afterLast: 'repeatLast' }],
})

function start(change: Partial<PlaygroundConfig> = {}, saved?: Saved) {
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

test.each<[string, Partial<PlaygroundConfig>]>([
  ['Cần ít nhất một', { scenarios: [] }],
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

test('an edited scenario becomes a draft, the original stays', async () => {
  const session = start()
  const [first] = session.presets
  const draft = { ...first, ...scenario('first-edited', { status: 200, delayMs: 0, body: 'new' }) }
  expect(session.draftId(first)).toBe('first-edited')
  await session.applyDraft(draft as typeof first)
  expect(await get(session)).toMatchObject({ body: 'new' })
  expect(session.registry().presets.map(({ id }) => id)).toEqual([
    'first',
    'second',
    'first-edited',
  ])

  // Editing the draft keeps its id. Editing the original again makes another one.
  expect(session.draftId(draft as typeof first)).toBe('first-edited')
  expect(session.draftId(first)).toBe('first-edited-2')
  await session.applyDraft({ ...draft, name: 'Renamed' } as typeof first)
  expect(session.store.getState().drafts.map(({ name }) => name)).toEqual(['Renamed'])

  expect(() => session.applyDraft(first)).toThrow('không ghi đè')
  await session.apply('first')
  expect(await get(session)).toMatchObject({ body: 'first' })
})

test('restores saved drafts, but only the ones that still fit the app', async () => {
  const good = scenario('mine')
  const saved = (drafts: unknown) => ({ scenarioId: 'mine', drafts: JSON.stringify(drafts) })
  const kept = start({}, saved([good]))
  expect(await get(kept)).toMatchObject({ body: 'mine' })
  expect(kept.store.getState().note).toBeNull()

  const bad = { ...scenario('old'), rules: [{ ...good.rules[0], endpoint: 'users.gone' }] }
  const partly = start({}, saved([bad, good, scenario('first')]))
  expect(partly.store.getState()).toMatchObject({
    drafts: [{ id: 'mine' }],
    scenario: { id: 'mine' },
  })
  expect(partly.store.getState().note).toContain('bị bỏ')

  const broken = start({}, { scenarioId: 'mine', drafts: '{' })
  expect(broken.store.getState()).toMatchObject({ drafts: [], scenario: { id: 'first' } })
})
