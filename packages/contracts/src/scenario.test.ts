import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { assertEndpoints, type Endpoint, type Endpoints } from './endpoints.ts'
import { changeOf, parseScenario, parseScenarioFile } from './scenario.ts'

const endpoints: Endpoints = {
  'users.list': { method: 'GET', path: '/api/users' },
  'users.delete': { method: 'DELETE', path: '/api/users/:id' },
  'users.clear': { method: 'DELETE', path: '/api/users' },
  'users.create': { method: 'POST', path: '/api/users' },
  'users.update': { method: 'PATCH', path: '/api/users/:id' },
  'users.reorder': { method: 'PUT', path: '/api/users' },
}
const sampleText = readFileSync('docs/delete-retry.v1.json', 'utf8')

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tests break the sample in ways its type forbids.
type Loose = any
function errorsOf(change: (scenario: Loose) => void) {
  const scenario = JSON.parse(sampleText)
  change(scenario)
  const result = parseScenario(scenario, endpoints)
  return result.ok ? [] : result.errors
}
const pathsOf = (change: (scenario: Loose) => void) => errorsOf(change).map(({ path }) => path)

test('accepts the sample file unchanged', () => {
  expect(parseScenarioFile(sampleText, endpoints)).toEqual({
    ok: true,
    scenario: JSON.parse(sampleText),
  })
  expect(parseScenarioFile(`\uFEFF${sampleText}`, endpoints).ok).toBe(true)
})

test('keeps what the tester has to do, without the spaces around it', () => {
  const withHint = (hint: string) =>
    parseScenario({ ...JSON.parse(sampleText), hint: ` ${hint}\n` }, endpoints)
  expect(withHint('Bấm Xóa\nBấm Thử lại')).toMatchObject({
    ok: true,
    scenario: { hint: 'Bấm Xóa\nBấm Thử lại' },
  })
  expect(withHint('x'.repeat(301))).toEqual({
    ok: false,
    errors: [{ path: 'hint', message: 'Phải dài tối đa 300 ký tự.' }],
  })
})

test('the plan shows the same sample', () => {
  const plan = readFileSync('docs/mvp-plan.md', 'utf8')
  const block = /```json\n(\{\s+"version": 1[\s\S]*?)```/.exec(plan)?.[1] ?? ''
  expect(JSON.parse(block)).toEqual(JSON.parse(sampleText))
})

test.each<[string, string, (scenario: Loose) => void]>([
  ['unknown version', 'version', (s) => (s.version = 2)],
  ['missing name', 'name', (s) => delete s.name],
  ['extra field', 'rules[0].url', (s) => (s.rules[0].url = 'https://evil.example')],
  ['unknown endpoint', 'rules[0].endpoint', (s) => (s.rules[0].endpoint = 'orders.list')],
  ['inherited name', 'rules[0].endpoint', (s) => (s.rules[0].endpoint = 'constructor')],
  ['unknown param', 'rules[1].params.slug', (s) => (s.rules[1].params.slug = 'x')],
  ['duplicate rule', 'rules[2]', (s) => s.rules.push(s.rules[1])],
  ['overlapping rule', 'rules[2]', (s) => s.rules.push({ ...s.rules[0] })],
  ['body on 204', 'rules[1].responses[1].body', (s) => (s.rules[1].responses[1].body = {})],
  [
    'fixture on 204',
    'rules[1].responses[1].fixture',
    (s) => (s.rules[1].responses[1].fixture = 'users'),
  ],
  ['body and fixture', 'rules[0].responses[0].fixture', (s) => (s.rules[0].responses[0].body = [])],
  [
    'missing fixture',
    'rules[0].responses[0].fixture',
    (s) => (s.rules[0].responses[0].fixture = 'teams'),
  ],
  [
    'inherited fixture',
    'rules[0].responses[0].fixture',
    (s) => (s.rules[0].responses[0].fixture = 'toString'),
  ],
  [
    'remove from missing fixture',
    'rules[1].responses[1].remove.fixture',
    (s) => (s.rules[1].responses[1].remove.fixture = 'teams'),
  ],
  [
    'remove unknown id',
    'rules[1].responses[1].remove.id',
    (s) => (s.rules[1].responses[1].remove.id = 9),
  ],
  [
    'remove another row',
    'rules[1].responses[1].remove.id',
    (s) => (s.rules[1].responses[1].remove.id = 7),
  ],
  ['remove without params', 'rules[1].responses[1].remove.id', (s) => delete s.rules[1].params],
  [
    'remove on a failure',
    'rules[1].responses[0].remove',
    (s) => (s.rules[1].responses[0].remove = { fixture: 'users', id: 42 }),
  ],
  ['row without id', 'fixtures.users[0].id', (s) => delete s.fixtures.users[0].id],
  ['same id', 'fixtures.users[2].id', (s) => s.fixtures.users.push({ id: 42 })],
  ['same id as text', 'fixtures.users[2].id', (s) => s.fixtures.users.push({ id: '42' })],
  [
    'long delay',
    'rules[0].responses[0].delayMs',
    (s) => (s.rules[0].responses[0].delayMs = 10_001),
  ],
  ['bad status', 'rules[0].responses[0].status', (s) => (s.rules[0].responses[0].status = 99)],
  ['no responses', 'rules[0].responses', (s) => (s.rules[0].responses = [])],
  [
    'too many responses',
    'rules[0].responses',
    (s) => (s.rules[0].responses = Array(11).fill({ status: 200 })),
  ],
  ['too many rules', 'rules', (s) => (s.rules = Array(201).fill(s.rules[0]))],
  [
    'too many rows',
    'fixtures.users',
    (s) => (s.fixtures.users = Array.from({ length: 1001 }, (_, id) => ({ id }))),
  ],
])('rejects %s at %s', (_name, path, change) => {
  expect(pathsOf(change)).toEqual([path])
})

test('accepts the same endpoint with different params', () => {
  const change = (s: Loose) =>
    s.rules.push({ ...s.rules[1], params: { id: '7' }, responses: [{ status: 403 }] })
  expect(errorsOf(change)).toEqual([])
})

test('a rule for some requests can stand next to the one for all others', () => {
  const only = (more: object) => (s: Loose) => s.rules.push({ ...s.rules[0], ...more })
  expect(errorsOf(only({ query: { page: '2' } }))).toEqual([])
  expect(errorsOf(only({ query: { q: '*' } }))).toEqual([])
  // The sample has one for the row 42.
  const others = { endpoint: 'users.delete', responses: [{ status: 403 }] }
  expect(errorsOf(only(others))).toEqual([])
  const twice = (s: Loose) => {
    only({ query: { page: '2', q: 'a' } })(s)
    only({ query: { q: 'a', page: '2' } })(s)
  }
  expect(errorsOf(twice)).toEqual([
    {
      path: 'rules[3]',
      message: 'Trùng request với rules[2]. Gộp lại hoặc đặt params, query khác nhau.',
    },
  ])
  expect(pathsOf(only({ query: { page: '' } }))).toEqual(['rules[2].query.page'])
  expect(errorsOf(only({ query: { page: 2 } }))).toEqual([
    { path: 'rules[2].query.page', message: 'Phải là chuỗi.' },
  ])
})

const change = (endpoint: string, response: object) => (s: Loose) =>
  s.rules.push({ endpoint, responses: [response], afterLast: 'repeatLast' })
const users = { fixture: 'users' }

test('a request can fail without an answer, but then nothing comes back or changes', () => {
  const lost = { status: 'networkError' }
  expect(errorsOf(change('users.create', { ...lost, delayMs: 3000 }))).toEqual([])
  expect(errorsOf(change('users.create', { ...lost, body: {} }))).toEqual([
    { path: 'rules[2].responses[0].body', message: 'Mất mạng thì không được có nội dung.' },
  ])
  expect(pathsOf(change('users.create', { ...lost, add: users }))).toEqual([
    'rules[2].responses[0].add',
  ])
})

test.each([
  [undefined, 'Thiếu trường bắt buộc.'],
  [99, 'Phải từ 200.'],
  [600, 'Phải không quá 599.'],
  [200.5, 'Phải là số nguyên.'],
  ['offline', 'Phải là số.'],
])('explains the status %s', (status, message) => {
  expect(errorsOf((s) => (s.rules[0].responses[0].status = status))).toEqual([
    { path: 'rules[0].responses[0].status', message },
  ])
})

test('accepts responses that add, update and remove any row', () => {
  const valid = (s: Loose) => {
    s.rules.pop()
    change('users.create', { status: 201, add: users })(s)
    change('users.update', { status: 204, update: users })(s)
    change('users.delete', { status: 204, remove: users })(s)
  }
  expect(errorsOf(valid)).toEqual([])
})

test('knows what a request most likely does to the rows', () => {
  const of = (method: string, path: string) =>
    changeOf({ method, path } as Endpoint, {
      ...endpoints,
      'teams.members': { method: 'GET', path: '/api/teams/:id/members' },
    })
  expect(of('GET', '/api/users')).toBeUndefined()
  expect(of('POST', '/api/users')).toBe('add')
  expect(of('PATCH', '/api/users/:id')).toBe('update')
  expect(of('DELETE', '/api/users/:id')).toBe('remove')
  // An order that is cancelled is there already. A new member goes to a list of its own.
  expect(of('POST', '/api/orders/:id/cancel')).toBe('update')
  expect(of('POST', '/api/teams/:id/members')).toBe('add')
})

test('a POST may change the row that its path names', () => {
  const lock = { 'users.lock': { method: 'POST', path: '/api/users/:id/lock' } } as const
  const scenario = JSON.parse(sampleText)
  change('users.lock', { status: 200, update: users })(scenario)
  expect(parseScenario(scenario, { ...endpoints, ...lock }).ok).toBe(true)
})

test('a response that removes a row can have a body', () => {
  const success = { status: 200, body: { success: true }, remove: users }
  const valid = (s: Loose) => {
    s.rules.pop()
    change('users.delete', success)(s)
  }
  expect(errorsOf(valid)).toEqual([])
})

test.each<[string, string, object]>([
  ['add', 'users.update', { status: 200, add: users }],
  ['add', 'users.create', { status: 422, add: users }],
  ['add.fixture', 'users.create', { status: 201, add: { fixture: 'teams' } }],
  ['update', 'users.create', { status: 201, update: users }],
  ['update', 'users.update', { status: 500, update: users }],
  // Nothing in these paths says which row it is.
  ['update', 'users.reorder', { status: 200, update: users }],
  ['remove', 'users.clear', { status: 204, remove: users }],
])('rejects a wrong %s for %s', (field, endpoint, response) => {
  expect(pathsOf(change(endpoint, response))).toEqual([`rules[2].responses[0].${field}`])
})

test('reports every field in plain Vietnamese', () => {
  expect(
    errorsOf((s) => {
      delete s.id
      s.rules[0].responses[0].delayMs = -1
      s.rules[1].afterLast = 'loop'
    }),
  ).toEqual([
    { path: 'id', message: 'Thiếu trường bắt buộc.' },
    { path: 'rules[0].responses[0].delayMs', message: 'Phải từ 0.' },
    { path: 'rules[1].afterLast', message: 'Chỉ nhận: repeatLast, block.' },
  ])
})

test('rejects unreadable, oversized and deeply nested files without throwing', () => {
  const messageOf = (text: string) => {
    const result = parseScenarioFile(text, endpoints)
    return result.ok ? null : result.errors[0]?.message
  }
  expect(messageOf('{')).toBe('File không phải JSON hợp lệ.')
  expect(messageOf('null')).toBe('Phải là một object.')
  // Three bytes per character, so counting characters would let it through.
  expect(messageOf(`"${'ệ'.repeat(1_800_000)}"`)).toBe('File lớn hơn 5 MB.')
  const deep = `${'['.repeat(200_000)}${']'.repeat(200_000)}`
  expect(messageOf(sampleText.replace('{ "code": "DELETE_FAILED" }', deep))).toBe(
    'Dữ liệu lồng nhau quá sâu.',
  )
})

test.each<[string, Endpoints]>([
  ['không hợp lệ', { 'Users list': { method: 'GET', path: '/api/users' } }],
  ['không hợp lệ', { users: { method: 'GET', path: '/api/*' } }],
  ['không hợp lệ', { users: { method: 'GET', path: '/api/users?q=1' } }],
  ['không hợp lệ', { users: { method: 'GET', path: '/api/:id/:id' } }],
  ['trùng', { a: { method: 'GET', path: '/api/:id' }, b: { method: 'GET', path: '/api/:key' } }],
])('rejects an endpoint list: %s %j', (message, list) => {
  expect(() => assertEndpoints(list)).toThrow(message)
})
