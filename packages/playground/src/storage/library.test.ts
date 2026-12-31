import 'fake-indexeddb/auto'
import type { Scenario } from '@ui-state-playground/contracts'
import { Dexie } from 'dexie'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createSession } from '../session.ts'
import { copyOf } from './ids.ts'
import { createLibrary, MAX_SAVED, type Library } from './library.ts'

const endpoints = { 'users.list': { method: 'GET', path: '/api/users' } } as const
const scenario = (id: string, name = id, endpoint = 'users.list'): Scenario => ({
  version: 1,
  id,
  name,
  fixtures: {},
  rules: [
    { endpoint, responses: [{ status: 200, delayMs: 0, body: name }], afterLast: 'repeatLast' },
  ],
})

let open: Library[] = []

/** One tab. All tabs of a test share the database. */
async function openTab(
  { running, unsaved }: { running?: Scenario; unsaved?: Scenario[] } = {},
  api = endpoints as Parameters<typeof createLibrary>[1],
) {
  const session = createSession(
    {
      api: { prefix: '/api/', endpoints: api },
      scenarios: [{ ...scenario('preset'), rules: scenario('x', 'x', Object.keys(api)[0]).rules }],
      refresh: async () => {},
    },
    'https://app.test',
    { running },
  )
  const library = createLibrary(session, api, { unsaved })
  open.push(library)
  await vi.waitFor(() => expect(library.store.getState().status).not.toBe('loading'))
  const ids = () => session.store.getState().drafts.map(({ id }) => id)
  const unsavedIds = () => library.store.getState().unsaved.map(({ id }) => id)
  return { session, library, ids, unsavedIds }
}

const refuse = (method: 'open' | 'put', name: string) => {
  const throws = () => {
    throw new DOMException('refused', name)
  }
  return method === 'open'
    ? vi.spyOn(IDBFactory.prototype, 'open').mockImplementation(throws)
    : vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(throws)
}

beforeEach(() => Dexie.delete('ui-state-playground'))
afterEach(() => {
  vi.restoreAllMocks()
  for (const library of open) library.close()
  open = []
})

test('saves, shows in other tabs, renames and removes', async () => {
  const [a, b] = [await openTab(), await openTab()]
  expect(await a.library.save(scenario('one', 'Một'))).toMatchObject({ id: 'one' })
  expect(a.ids()).toEqual(['one'])
  await vi.waitFor(() => expect(b.ids()).toEqual(['one']))

  await b.library.rename('one', 'Đổi')
  await vi.waitFor(() => expect(a.session.find('one')?.name).toBe('Đổi'))
  await a.library.remove('one')
  await vi.waitFor(() => expect(b.ids()).toEqual([]))
  expect((await openTab()).ids()).toEqual([])
})

test('never writes over something else with the same id', async () => {
  const { library, session } = await openTab()
  await library.save(scenario('one', 'first'))
  expect((await library.save(scenario('one', 'second'))).id).toBe('one-2')
  expect((await library.save(scenario('preset', 'third'))).id).toBe('preset-2')
  expect(session.find('one')?.name).toBe('first')

  const long = scenario('a'.repeat(64))
  await library.save(long)
  expect((await library.save({ ...long, name: 'b' })).id).toBe(`${'a'.repeat(56)}-2`)
  expect(copyOf(scenario('x', 'n'.repeat(120)), 'copy', '(bản sao)').name).toHaveLength(120)
})

test('an edit replaces the version it came from, but not a newer one', async () => {
  const [a, b] = [await openTab(), await openTab()]
  const base = await a.library.save(scenario('one', 'v1'))
  const newer = await b.library.save({ ...base, name: 'v2' }, base)
  expect(newer.id).toBe('one')

  const mine = await a.library.save({ ...base, name: 'mine' }, base)
  expect(mine).toMatchObject({ id: 'one-copy', name: 'mine (bản riêng)' })
  expect(a.library.store.getState().note).toContain('tab khác')
  await vi.waitFor(() => expect(a.session.find('one')?.name).toBe('v2'))
})

test('a scenario deleted in another tab stays in the tab that runs it', async () => {
  const [a, b] = [await openTab(), await openTab()]
  const { id } = await a.library.save(scenario('one'))
  await a.session.apply(id)
  await vi.waitFor(() => expect(b.ids()).toEqual(['one']))
  await b.library.remove('one')
  await vi.waitFor(() => expect(a.unsavedIds()).toEqual(['one']))
  expect(a.ids()).toEqual(['one'])
  await a.library.saveAll()
  expect(a.unsavedIds()).toEqual([])
  await vi.waitFor(() => expect(b.ids()).toEqual(['one']))
})

test('removing the running scenario moves on to the first one', async () => {
  const { library, session, ids, unsavedIds } = await openTab()
  await session.apply((await library.save(scenario('one'))).id)
  await library.remove('one')
  expect(session.store.getState().scenario.id).toBe('preset')
  expect([ids(), unsavedIds()]).toEqual([[], []])
})

test('without IndexedDB everything works in the tab, and can be saved later', async () => {
  const blocked = refuse('open', 'SecurityError')
  const { library, session, ids, unsavedIds } = await openTab({ running: scenario('running') })
  expect(library.store.getState().status).toBe('failed')
  expect(unsavedIds()).toEqual(['running'])

  const first = await library.save(scenario('one', 'v1'))
  await session.apply(first.id)
  // Editing it keeps one version. Something else with that id gets its own.
  expect(await library.save({ ...first, name: 'v2' }, first)).toMatchObject({ id: 'one' })
  expect((await library.save(scenario('one', 'other'))).id).toBe('one-2')
  await library.rename('one-2', 'renamed')
  expect(session.find('one-2')?.name).toBe('renamed')
  await library.remove('one-2')
  expect(ids().sort()).toEqual(['one', 'running'])

  blocked.mockRestore()
  await library.saveAll()
  expect(library.store.getState()).toMatchObject({ status: 'ready', unsaved: [] })
  expect((await openTab()).ids().sort()).toEqual(['one', 'running'])
})

test('when the disk is full, the saved version stays and the new one is kept in the tab', async () => {
  const { library, session, unsavedIds } = await openTab()
  const base = await library.save(scenario('one', 'v1'))
  const full = refuse('put', 'QuotaExceededError')
  const kept = await library.save({ ...base, name: 'v2' }, base)
  expect(kept.id).toBe('one-2')
  expect(unsavedIds()).toEqual(['one-2'])
  expect(session.find('one')?.name).toBe('v1')
  full.mockRestore()
  expect((await openTab()).session.find('one')?.name).toBe('v1')
})

test('stops at the limit without losing the new one', async () => {
  const { library, unsavedIds } = await openTab()
  for (let count = 0; count < MAX_SAVED; count++) await library.save(scenario(`s-${count}`))
  await library.save(scenario('extra'))
  expect(unsavedIds()).toEqual(['extra'])
  expect(library.store.getState().note).toContain('đã đủ 100')
  // Changing one that is there still works.
  const [first] = [scenario('s-0')]
  expect(await library.save({ ...first, name: 'new' }, first)).toMatchObject({ id: 's-0' })
})

test('leaves scenarios for another build alone, and does not take their id', async () => {
  const other = { 'teams.list': { method: 'GET', path: '/api/teams' } } as const
  const team = await openTab({}, other)
  await team.library.save(scenario('one', 'team', 'teams.list'))
  const { library, ids } = await openTab()
  expect(library.store.getState().hidden).toBe(1)
  expect(ids()).toEqual([])
  expect((await library.save(scenario('one'))).id).toBe('one-2')
  await vi.waitFor(() => expect(team.library.store.getState().hidden).toBe(1))
  expect(team.session.find('one')?.name).toBe('team')
})

test('after a reload the tab still runs its own copy', async () => {
  const before = await openTab()
  const old = await before.library.save(scenario('one', 'v1'))
  await before.library.save({ ...old, name: 'v2' }, old)
  const { session, unsavedIds } = await openTab({ running: old, unsaved: [scenario('only-here')] })
  expect(session.store.getState().scenario.name).toBe('v1')
  expect(session.find('one')?.name).toBe('v2')
  expect(unsavedIds()).toEqual(['only-here'])
})

test('a scenario that is being tried is only listed after it was saved', async () => {
  const { library, session, ids, unsavedIds } = await openTab()
  await session.tryOut(scenario('trial'))
  await library.save(scenario('other'))
  expect([ids(), unsavedIds()]).toEqual([['other'], []])

  // Saved by another tab, it is no longer something only this tab knows.
  const other = await openTab()
  await other.session.tryOut(scenario('trial'))
  await library.save(session.store.getState().scenario)
  await vi.waitFor(() => expect(other.session.store.getState().isTrial).toBe(false))
  expect(other.ids()).toEqual(['other', 'trial'])

  const { id } = session.store.getState().scenario
  await session.apply(id)
  expect(session.store.getState()).toMatchObject({ scenario: { id: 'trial' }, isTrial: false })
  expect([ids(), unsavedIds()]).toEqual([['other', 'trial'], []])
})
