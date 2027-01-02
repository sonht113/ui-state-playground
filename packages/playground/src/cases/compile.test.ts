import { NETWORK_ERROR } from '@ui-state-playground/contracts'
import { expect, test } from 'vitest'
import type { AppConfig } from '../config.ts'
import { createSession } from '../session.ts'
import { withSpecs } from '../spec/defaults.ts'
import { readOpenApi } from '../spec/openapi.ts'
import { aliasOfCall, planCase, type CaseEdit } from './compile.ts'
import type { TestCase } from './parse.ts'

const config: AppConfig = {
  api: {
    prefix: '/api/',
    endpoints: {
      'me.get': { method: 'GET', path: '/api/me', essential: true },
      'users.list': { method: 'GET', path: '/api/users' },
      'users.me': { method: 'GET', path: '/api/users/me' },
      'users.detail': { method: 'GET', path: '/api/users/:userId' },
      'users.create': { method: 'POST', path: '/api/users' },
      'stats.get': { method: 'GET', path: '/api/stats' },
    },
  },
  scenarios: [
    {
      version: 1,
      id: 'normal',
      name: 'Bình thường',
      fixtures: { users: [{ id: 'u-1', name: 'An', team: { id: 't', name: 'Đội 1' } }] },
      rules: [
        { endpoint: 'me.get', responses: [{ status: 200, body: { name: 'QC' } }] },
        { endpoint: 'users.list', responses: [{ status: 200, fixture: 'users' }] },
        { endpoint: 'users.detail', responses: [{ status: 200, fixture: 'users' }] },
        {
          endpoint: 'users.create',
          responses: [{ status: 201, add: { fixture: 'users' } }],
        },
        {
          endpoint: 'stats.get',
          responses: [{ status: 200, body: { total: 3, items: [1, 2], unit: 'người' } }],
        },
      ].map((rule) => ({ ...rule, afterLast: 'repeatLast' })),
    },
  ],
  refresh: async () => undefined,
}
const session = createSession(config, 'http://app.test')

const about: TestCase = {
  key: 'tc-1',
  code: 'TC-1',
  title: 'Danh sách',
  page: '/users',
  screen: '',
  before: '',
  steps: '1. Mở màn hình',
  expected: '',
}
const plan = (more: Partial<TestCase>, edit: CaseEdit = {}) =>
  planCase({ ...about, ...more }, edit, session)
const planApi = (call: string, text: string, data?: unknown) => {
  const { state, scenario, problems, missing } = plan({ apis: [{ call, text, data }] })
  const alias = aliasOfCall(call, config.api.endpoints, '/api/')
  const rule = scenario?.rules.find(({ endpoint }) => endpoint === alias)
  return { state, problems, missing, users: scenario?.fixtures.users, responses: rule?.responses }
}

test.each([
  ['GET /api/users', 'users.list'],
  ['GET /users', 'users.list'],
  ['GET /users/', 'users.list'],
  ['GET /users?page=2', 'users.list'],
  ['GET /users/me', 'users.me'],
  ['GET /users/:id', 'users.detail'],
  ['GET /users/{id}', 'users.detail'],
  ['GET /users/12', 'users.detail'],
  ['GET /users/export', undefined],
  ['DELETE /users', undefined],
  ['GET /orders', undefined],
])('finds the API of %s', (call, alias) =>
  expect(aliasOfCall(call, config.api.endpoints, '/api/')).toBe(alias),
)

test('keeps the rest of the app as it is', () => {
  const { state, scenario } = plan({ apis: [{ call: 'GET /users', text: 'rỗng' }] })
  expect(state).toBe('ready')
  expect(scenario).toMatchObject({
    id: 'case-tc-1',
    name: 'TC-1: Danh sách',
    hint: '1. Mở màn hình',
    fixtures: { users: [] },
  })
  expect(scenario?.rules).toHaveLength(5)
})

test('makes the number of rows that the test case asks for', () => {
  const { users } = planApi('GET /users', '3 dòng')
  expect(users?.map(({ id }) => id)).toEqual(['u-1', 'u-1-2', 'u-1-3'])
})

test('changes only the fields that the test case names', () => {
  const { users } = planApi('GET /users', '2 dòng', [{ team: { name: 'Đội dài' } }])
  expect(users?.[0]).toEqual({ id: 'u-1', name: 'An', team: { id: 't', name: 'Đội dài' } })
  expect(users?.[1]).toMatchObject({ team: { name: 'Đội 1' } })
  const { responses } = planApi('GET /stats', 'thành công', { total: 9 })
  expect(responses).toMatchObject([{ body: { total: 9, items: [1, 2], unit: 'người' } }])
})

test('empties an answer that is written out', () => {
  const { responses } = planApi('GET /stats', 'rỗng')
  expect(responses).toMatchObject([{ body: { total: 0, items: [], unit: 'người' } }])
})

test('a failure that passes stays until the person tries again', () => {
  const { responses } = planApi('GET /users', 'lỗi 500 rồi thành công')
  expect(responses).toMatchObject([{ status: 500, untilAction: true }, { status: 200 }])
  expect(responses?.[1]).not.toHaveProperty('untilAction')
  const changing = planApi('POST /users', 'lỗi 422 rồi thành công', { message: 'Trùng' })
  expect(changing.responses?.map(({ status }) => status)).toEqual([422, 201])
  expect(planApi('POST /users', 'lỗi 422', { message: 'Trùng' }).responses).toMatchObject([
    { status: 422, body: { code: 'UNPROCESSABLE', message: 'Trùng' } },
  ])
  expect(planApi('GET /users', 'mất mạng').responses).toMatchObject([{ status: NETWORK_ERROR }])
})

test('says why a test case cannot run', () => {
  expect(planApi('GET /orders', 'rỗng')).toMatchObject({
    state: 'blocked',
    missing: ['GET /orders'],
  })
  expect(planApi('GET /users', 'màu xanh').problems).toEqual([expect.stringContaining('màu xanh')])
  expect(plan({ real: 'gửi email' }).state).toBe('real')
})

test.each([
  ['Danh sách rỗng khi chưa có người dùng', '/users', 'users.list', 'rỗng'],
  ['Lỗi server khi mở danh sách', '/users', 'users.list', 'lỗi 500'],
  ['Lỗi 500 khi thêm người dùng', '/users', 'users.create', 'lỗi 500'],
  ['Mở người dùng không tồn tại', '/users/:id', 'users.detail', 'lỗi 404'],
])('guesses from “%s”', (title, page, alias, text) => {
  const { isGuess, apis, state } = plan({ title, page })
  expect({ isGuess, state }).toEqual({ isGuess: true, state: 'ready' })
  expect(apis).toMatchObject([{ alias, text }])
})

test('runs with the usual data when the text says nothing', () => {
  expect(plan({ title: 'Đổi màu nút' })).toMatchObject({ state: 'open', isGuess: false, apis: [] })
  expect(plan({ apis: [] })).toMatchObject({ state: 'ready' })
})

test('what a person changed wins', () => {
  const apis = [{ call: 'GET /users', text: 'rỗng' }]
  expect(plan({ real: 'x' }, { apis }).state).toBe('ready')
  const scenario = { ...session.presets[0], id: 'other', name: 'Tự sửa' }
  expect(plan({ apis }, { scenario }).scenario).toMatchObject({ id: 'case-tc-1', name: 'Tự sửa' })
})

test('makes complete rows from the API file', () => {
  const file = readOpenApi(
    {
      openapi: '3.0.0',
      info: { title: 'App', version: '1' },
      paths: {
        '/api/orders': {
          get: {
            responses: {
              200: {
                content: {
                  'application/json': {
                    schema: { type: 'array', items: { $ref: '#/components/schemas/Order' } },
                  },
                },
              },
            },
          },
        },
      },
      components: {
        schemas: {
          Order: {
            type: 'object',
            properties: { id: { type: 'integer' }, code: { type: 'string' } },
          },
        },
      },
    },
    '/api/',
  )
  if (!file.ok) throw new Error(file.message)
  const { config: whole, defaults } = withSpecs(config, [file.spec])
  const own = createSession(whole, 'http://app.test', {}, defaults)
  const { scenario, state } = planCase(
    { ...about, apis: [{ call: 'GET /orders', text: '40 dòng' }] },
    {},
    own,
  )
  expect(state).toBe('ready')
  expect(scenario?.fixtures.orders).toHaveLength(40)
  expect(new Set(scenario?.fixtures.orders?.map(({ id }) => id)).size).toBe(40)
  expect(scenario?.fixtures.orders?.[39]).toMatchObject({ code: expect.any(String) as string })
})

test('a test case about one page leaves the others as they are', () => {
  const { state, scenario } = plan({
    apis: [
      { call: 'GET /users?page=2', text: 'lỗi 500 rồi thành công' },
      { call: 'GET /users?q=*', text: 'chậm 3 giây' },
      { call: 'GET /users?status={status}', text: 'rỗng' },
      // Written last, but it is about all of them.
      { call: 'GET /users', text: '3 dòng' },
    ],
  })
  expect(state).toBe('ready')
  expect(scenario?.fixtures).toMatchObject({ users: [{ id: 'u-1' }, {}, {}], empty: [] })
  const rules = scenario?.rules.filter(({ endpoint }) => endpoint === 'users.list')
  expect(rules).toMatchObject([
    { responses: [{ status: 200, fixture: 'users' }] },
    { query: { page: '2' }, responses: [{ status: 500, untilAction: true }, { status: 200 }] },
    { query: { q: '*' }, responses: [{ status: 200, delayMs: 3000 }] },
    { query: { status: '*' }, responses: [{ status: 200, fixture: 'empty' }] },
  ])
  expect(rules?.[0]).not.toHaveProperty('query')
})

test.each([
  ['2 dòng', undefined],
  ['thành công', [{ name: 'Bình' }]],
])('says that rows cannot be set for one page only: %s', (text, data) => {
  const { state, problems } = planApi('GET /users?page=2', text, data)
  expect(state).toBe('blocked')
  expect(problems).toEqual([expect.stringContaining('chỉ đặt được rỗng, chậm hoặc lỗi')])
})

test('fields that differ on one page stay as they are on the others', () => {
  const { scenario } = plan({
    apis: [{ call: 'GET /users?page=2', text: 'thành công', data: { name: 'Bình' } }],
  })
  expect(scenario?.fixtures).toMatchObject({ users: [{ name: 'An' }], users2: [{ name: 'Bình' }] })
  expect(scenario?.rules.at(-1)).toMatchObject({ responses: [{ fixture: 'users2' }] })
})

test('an answer that is written out can differ for one page', () => {
  const { scenario } = plan({
    apis: [{ call: 'GET /stats?range=week', text: 'thành công', data: { total: 9 } }],
  })
  expect(scenario?.rules.slice(-2)).toMatchObject([
    { endpoint: 'stats.get', responses: [{ body: { total: 3 } }] },
    { query: { range: 'week' }, responses: [{ body: { total: 9, unit: 'người' } }] },
  ])
})
