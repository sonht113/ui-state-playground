import 'fake-indexeddb/auto'
import { Dexie } from 'dexie'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { pilotApi } from '../../../../tests/support/openapi.ts'
import { parseCases } from '../cases/parse.ts'
import type { PlaygroundConfig } from '../config.ts'
import { openFiles, type Files } from './files.ts'

vi.stubGlobal('document', { documentElement: { lang: 'vi' } })

let open: Files[] = []
async function openTab(more: Partial<PlaygroundConfig> = {}, openapi?: unknown) {
  const files = await openFiles({
    api: { prefix: '/api/', openapi },
    refresh: async () => {},
    ...more,
  })
  open.push(files)
  const list = () =>
    files.store.getState().cases.map(({ key, title, result }) => [key, title, result?.status])
  return { files, list }
}
const cases = (...lines: string[]) =>
  parseCases(lines.map((line) => `## ${line}\nBước: x`).join('\n')).cases

const itemOf = (files: Files, key: string) => {
  const item = files.store.getState().cases.find((other) => other.key === key)
  if (!item) throw new Error(`no ${key}`)
  return item
}

beforeEach(() => Dexie.delete('ui-state-playground-files'))
afterEach(() => {
  vi.restoreAllMocks()
  for (const files of open) files.close()
  open = []
})

test('keeps test cases, also for other tabs and later', async () => {
  const [a, b] = [await openTab(), await openTab()]
  await a.files.saveCases(cases('TC-1: Một', 'TC-2: Hai'), true)
  await a.files.setResult(itemOf(a.files, 'tc-1'), 'passed')
  const wanted = [
    ['tc-1', 'Một', 'passed'],
    ['tc-2', 'Hai', undefined],
  ]
  expect(a.list()).toEqual(wanted)
  await vi.waitFor(() => expect(b.list()).toEqual(wanted))
  expect((await openTab()).list()).toEqual(wanted)
  await b.files.clearResults()
  await b.files.removeCases(['tc-2'])
  await vi.waitFor(() => expect(a.list()).toEqual([['tc-1', 'Một', undefined]]))
})

test('a new version replaces by code, and asks for a new result when it says something else', async () => {
  const { files, list } = await openTab()
  await files.saveCases(cases('TC-1: Một', 'TC-2: Hai'), true)
  await files.setResult(itemOf(files, 'tc-1'), 'passed')
  await files.setResult(itemOf(files, 'tc-2'), 'failed')
  await files.chooseApis('tc-2', [{ call: 'GET /users', text: 'rỗng' }])
  await files.saveCases(cases('TC-3: Ba', 'TC-2: Hai mới', 'TC-1: Một'), true)
  expect(list()).toEqual([
    ['tc-1', 'Một', 'passed'],
    ['tc-2', 'Hai mới', undefined],
    ['tc-3', 'Ba', undefined],
  ])
  const edit = () => files.store.getState().cases[1]?.edit
  expect(edit()?.apis).toHaveLength(1)
  await files.saveCases(cases('TC-2: Hai mới'), false)
  expect(edit()).toEqual({})
})

test('test cases of the app stay, and can be replaced and put back', async () => {
  const { files, list } = await openTab({ testCases: ['## A-1: Có sẵn\nBước: x'] })
  await files.setResult(itemOf(files, 'a-1'), 'passed')
  await files.saveCases(cases('B-1: Thêm', 'A-1: Bản khác'), true)
  expect(list()).toEqual([
    ['a-1', 'Bản khác', undefined],
    ['b-1', 'Thêm', undefined],
  ])
  await files.removeCases(['a-1', 'b-1'])
  expect(list()).toEqual([['a-1', 'Có sẵn', undefined]])
})

test('a file replaces the one of the same name, and removing it brings back the one of the app', async () => {
  const versions = async () =>
    (await openTab({}, pilotApi())).files.apiFiles.map(({ spec, at }) => [spec.version, !!at])
  const { files } = await openTab({}, pilotApi())
  const next = pilotApi('2.0')
  delete next.paths['/api/stats/total']
  next.paths['/api/teams'] = { get: { responses: { 204: {} } } }
  const read = files.read(next)
  if (!read.ok) throw new Error(read.message)
  expect(files.compare(read.spec)).toMatchObject({
    old: { version: '1.0' },
    added: ['GET /api/teams'],
    changed: [],
    removed: ['GET /api/stats/total'],
  })
  await files.saveApi(next, read.spec)
  expect(await versions()).toEqual([['2.0', true]])
  await files.removeApi('Pilot API')
  expect(await versions()).toEqual([['1.0', false]])
})

test('works in this tab only when the browser stores nothing', async () => {
  vi.spyOn(IDBFactory.prototype, 'open').mockImplementation(() => {
    throw new DOMException('refused', 'SecurityError')
  })
  const { files, list } = await openTab()
  expect(files.store.getState().isBroken).toBe(true)
  await files.saveCases(cases('TC-1: Một'), true)
  await files.setResult(itemOf(files, 'tc-1'), 'failed')
  expect(list()).toEqual([['tc-1', 'Một', 'failed']])
  await expect(files.removeApi('x')).rejects.toThrow()
})

test('tells about a file that does not fit the app any more', async () => {
  const { files } = await openTab()
  const read = files.read(pilotApi())
  if (!read.ok) throw new Error(read.message)
  await files.saveApi(pilotApi(), read.spec)
  const later = await openTab({ api: { prefix: '/v2/' } })
  expect(later.files.apiFiles).toEqual([])
  expect(later.files.unusable).toEqual([
    { name: 'Pilot API', message: expect.stringContaining('/v2/') as string },
  ])
})

test('a new build that changes a test case asks for a new result', async () => {
  const build = (title: string) => openTab({ testCases: `## A-1: ${title}\nBước: x` })
  const { files } = await build('Cũ')
  await files.setResult(itemOf(files, 'a-1'), 'passed')
  expect((await build('Cũ')).list()).toEqual([['a-1', 'Cũ', 'passed']])
  expect((await build('Mới')).list()).toEqual([['a-1', 'Mới', undefined]])
})

test('refuses an API file of the app that is wrong', async () => {
  await expect(openTab({}, { swagger: '2.0' })).rejects.toThrow('api.openapi')
})
