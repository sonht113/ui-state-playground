import { assertEndpoints, type Scenario } from '@ui-state-playground/contracts'
import { expect, test } from 'vitest'
import type { ApiEndpoint } from './engine/engine.ts'
import {
  apisOn,
  changedApis,
  createPages,
  declarationFor,
  nameOfPage,
  withoutIds,
} from './pages.ts'

const endpoints: Record<string, ApiEndpoint> = {
  me: { method: 'GET', path: '/api/admin/me', essential: true },
  'auth.login': { method: 'POST', path: '/api/admin/auth/login', essential: true },
  'companies.list': { method: 'GET', path: '/api/admin/companies' },
  'companies.detail': { method: 'GET', path: '/api/admin/companies/:id' },
  'companies.create': { method: 'POST', path: '/api/admin/companies' },
  'companies.delete': { method: 'DELETE', path: '/api/admin/companies/:id' },
  'users.list': { method: 'GET', path: '/api/admin/users' },
  'users.create': { method: 'POST', path: '/api/admin/users' },
  'users.lock': { method: 'POST', path: '/api/admin/users/:id/lock' },
}
const api = { prefix: '/api/', endpoints } as const

/** An app whose address the test changes. */
function open(first: string) {
  let at = first
  const pages = createPages(() => withoutIds(at))
  const read = (...calls: string[]) => calls.forEach((call) => pages.note(call, true))
  return {
    pages,
    read,
    /** A link: the address changes, then the page loads its data. */
    click(to: string, ...calls: string[]) {
      pages.act()
      at = to
      read(...calls)
    },
    goBack(to: string) {
      at = to
      pages.look(true)
    },
    arrive(to: string) {
      at = to
      pages.look()
    },
    apis: () => apisOn(pages.store.getState(), api),
    calls: () => pages.store.getState().calls,
  }
}

test.each([
  ['/users/42', '/users/:id'],
  ['/users/0b9f7c1e-5a55-4c0b-9d1f-0d8f7f0a3f11/edit', '/users/:id/edit'],
  ['/api/v1/firmware-versions/', '/api/v1/firmware-versions'],
  ['/', '/'],
])('%s is the page %s', (path, page) => {
  expect(withoutIds(path)).toBe(page)
})

test.each([
  ['/admin/index.html#/users/:id', '/users/:id'],
  ['/#', '/'],
  ['/users', '/users'],
])('people call %s the page %s', (page, name) => {
  expect(nameOfPage(page)).toBe(name)
})

test('remembers what was sent, for all pages', () => {
  const app = open('/orders')
  const query = (text: string) => ({ query: new URLSearchParams(text) })
  const row = (id: string) => ({ row: { place: '/api/orders/:', id } })
  app.pages.note('orders.list', true, query('page=1'))
  app.pages.note('orders.list', true, query('page=2'))
  app.pages.note('orders.detail', true, row('7'))
  const before = app.pages.store.getState()
  app.pages.note('orders.list', true, query('page=2'))
  app.pages.note('orders.detail', true, row('7'))
  const { queries, rows } = app.pages.store.getState()
  expect(queries).toEqual({ 'orders.list': ['page=1', 'page=2'], 'orders.detail': [''] })
  expect(rows).toEqual({ '/api/orders/:': ['7'] })
  // The panel is drawn again only for something new.
  expect(app.pages.store.getState()).toBe(before)
})

test('requests sent together keep their place, whichever arrives first', () => {
  const [one, other] = [open('/'), open('/')]
  one.read('users.list', 'companies.list')
  other.read('companies.list', 'users.list')
  expect(one.apis().called).toEqual(['companies.list', 'users.list'])
  expect(other.apis().called).toEqual(['companies.list', 'users.list'])
})

test('each page has its own APIs, the ones few other pages call first', () => {
  const app = open('/companies')
  app.read('me', 'companies.list')
  expect(app.apis()).toMatchObject({
    called: ['companies.list'],
    likely: ['companies.create', 'companies.delete'],
  })
  // The list of companies is only there to fill a select.
  app.click('/users', 'me', 'companies.list', 'users.list')
  expect(app.apis()).toMatchObject({
    called: ['users.list', 'companies.list'],
    likely: ['users.create', 'users.lock'],
  })
  expect(app.apis().all.has('companies.create')).toBe(false)
  expect(app.apis().all.has('me')).toBe(true)

  // What was loaded before is shown again without a request.
  app.click('/companies')
  app.pages.look()
  expect(app.apis().called).toEqual(['companies.list'])
  app.pages.note('companies.delete', false)
  expect(app.apis()).toMatchObject({
    called: ['companies.list', 'companies.delete'],
    likely: ['companies.create'],
  })
})

test('who is logged in matters on every page, although only the first one asked', () => {
  const app = open('/companies')
  app.read('me', 'companies.list')
  app.click('/users', 'users.list')
  expect([...app.apis().shared]).toEqual(['me'])
  // Not an API of this page, which has to stay empty until the page calls something.
  expect(app.apis().all.has('me')).toBe(false)
  app.click('/devices')
  app.pages.look()
  expect(app.apis().all.size).toBe(0)

  // The name is enough when the developer did not mark it.
  const unmarked = { ...endpoints, me: { method: 'GET', path: '/api/admin/me' } as const }
  const state = app.pages.store.getState()
  expect([...apisOn(state, { ...api, endpoints: unmarked }).shared]).toEqual(['me'])
})

test('what only fills a select says nothing about the page, even when its own API is missing', () => {
  const isMissing = ([alias]: [string, ApiEndpoint]) => /^users\.(create|lock)$/.test(alias)
  const rest = Object.fromEntries(Object.entries(endpoints).filter((item) => !isMissing(item)))
  const app = open('/users')
  app.read('companies.list', 'users.list')
  const users = apisOn(app.pages.store.getState(), { ...api, endpoints: rest })
  expect(users).toMatchObject({ called: ['users.list', 'companies.list'], likely: [] })

  app.click('/devices', 'companies.list', 'GET /api/admin/devices')
  expect(app.apis()).toMatchObject({
    called: ['companies.list'],
    likely: [],
    undeclared: ['GET /api/admin/devices'],
  })
})

test('a page that calls nothing of its own gets what its address says', () => {
  const app = open('/companies/new')
  app.read('me')
  expect(app.apis()).toMatchObject({
    called: [],
    likely: ['companies.create', 'companies.delete'],
  })
  app.click('/login', 'me')
  expect(app.apis()).toMatchObject({ called: [], likely: ['auth.login'] })
  // Nothing in this address is the name of an API, so the lists it reads decide.
  app.click('/nhan-su', 'users.list')
  expect(app.apis()).toMatchObject({
    called: ['users.list'],
    likely: ['users.create', 'users.lock'],
  })
})

test('data that a router loads before it changes the address belongs to the new page', () => {
  const app = open('/companies')
  app.read('companies.list')
  app.pages.act()
  app.read('users.list', 'companies.list')
  app.pages.note('users.create', false)
  app.arrive('/users')
  expect(app.calls()).toEqual({
    '/companies': ['companies.list', 'users.create'],
    '/users': ['users.list', 'companies.list'],
  })
})

test('going back does not take the data of the page that is left', () => {
  const app = open('/companies')
  app.read('companies.list')
  app.click('/users', 'users.list')
  app.goBack('/companies')
  expect(app.calls()).toEqual({ '/companies': ['companies.list'], '/users': ['users.list'] })
})

test('only scenarios that change an API of the page are about it', () => {
  const rule = (endpoint: string, status = 200, fixture?: string) => ({
    endpoint,
    responses: [{ status, delayMs: 0, ...(fixture && { fixture }) }],
    afterLast: 'repeatLast' as const,
  })
  const scenario = (rules: Scenario['rules'], rows = 1): Scenario => ({
    version: 1,
    id: 'x',
    name: 'x',
    fixtures: { users: Array.from({ length: rows }, (_, id) => ({ id })) },
    rules,
  })
  const normal = scenario([rule('users.list', 200, 'users'), rule('users.create'), rule('me')])
  expect(changedApis(normal, normal)).toEqual([])
  // One that leaves an API out was not made for its screen.
  expect(changedApis(scenario([rule('users.create', 409)]), normal)).toEqual(['users.create'])
  expect(changedApis(scenario(normal.rules, 3), normal)).toEqual(['users.list'])
})

test('writes the config for APIs that are not declared', () => {
  const app = open('/firmware')
  app.read('GET /api/v1/firmware-versions', 'GET /api/v1/firmware-versions/overview')
  const { undeclared, called } = app.apis()
  expect(called).toEqual([])
  const text = declarationFor(
    [...undeclared, 'PUT /api/v1/teams/:id/files/:id', 'DELETE /api/v1/2fa/:id'],
    '/api/v1/',
  )
  expect(text).toContain(
    "'firmwareVersions.list': { method: 'GET', path: '/api/v1/firmware-versions'",
  )
  const [declared = '', rules = ''] = text.split('// rules của từng kịch bản')
  const parsed = Function(`return {${declared}}`)()
  expect(Object.keys(parsed)).toEqual([
    'firmwareVersions.list',
    'firmwareVersions.overview',
    'teams.files.update',
    'fa.delete',
  ])
  expect(() => assertEndpoints(parsed)).not.toThrow()
  const rule = { endpoint: 'fa.delete', responses: [{ status: 204 }], afterLast: 'repeatLast' }
  expect(Function(`return [${rules}]`)().at(-1)).toEqual(rule)
})
