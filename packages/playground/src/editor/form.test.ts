import { parseScenario, type Endpoints, type Scenario } from '@ui-state-playground/contracts'
import { expect, test } from 'vitest'
import sample from '../../../../docs/delete-retry.v1.json'
import {
  checkForm,
  editFixture,
  listFor,
  newResponse,
  newRule,
  toForm,
  type ScenarioForm,
} from './form.ts'

const endpoints: Endpoints = {
  'users.list': { method: 'GET', path: '/api/users' },
  'users.delete': { method: 'DELETE', path: '/api/users/:id' },
  'users.create': { method: 'POST', path: '/api/users' },
  'users.update': { method: 'PUT', path: '/api/users/:id' },
  'teams.list': { method: 'GET', path: '/api/teams' },
  'teams.create': { method: 'POST', path: '/api/teams' },
  login: { method: 'POST', path: '/login' },
}
const parsed = parseScenario(sample, endpoints)
if (!parsed.ok) throw new Error('bad sample')
const { scenario } = parsed

/** The sample with one change: `list` is GET, `deletes` answers 500 and then 204. */
function edited(change: (parts: ReturnType<typeof partsOf>) => void) {
  const form = toForm(scenario, 'draft')
  change(partsOf(form))
  return checkForm(form, endpoints)
}
function partsOf(form: ScenarioForm) {
  const [list, deletes] = form.rules
  const [failure, success] = deletes?.responses ?? []
  const [page] = list?.responses ?? []
  const { users } = form.fixtures
  if (!list || !deletes || !failure || !success || !page || !users) throw new Error('bad sample')
  return { form, list, deletes, page, failure, success, users }
}
const errorsOf = (change: Parameters<typeof edited>[0]) => {
  const result = edited(change)
  return result.ok ? {} : Object.fromEntries(result.errors.map((e) => [e.path, e.message]))
}

test('a form that was not touched gives the same scenario', () => {
  expect(edited(() => {})).toEqual({ ok: true, scenario: { ...scenario, id: 'draft' } })
})

test('a rule for one page is written as in an address', () => {
  const limited = { ...scenario, rules: scenario.rules.map((rule) => ({ ...rule })) }
  const [list] = limited.rules
  if (!list) throw new Error('bad sample')
  limited.rules.push({ ...list, query: { page: '2', q: 'a&b' } })
  const form = toForm(limited, scenario.id)
  expect(form.rules[2]?.query).toBe('page=2&q=a%26b')
  expect(checkForm(form, endpoints)).toEqual({ ok: true, scenario: limited })
  const any = edited(({ list }) => (list.query = ' ?q=* '))
  expect(any.ok && any.scenario.rules[0]?.query).toEqual({ q: '*' })
  const cleared = edited(({ list }) => (list.query = ' '))
  expect(cleared).toEqual({ ok: true, scenario: { ...scenario, id: 'draft' } })
})

test('the hint can be added, and clearing it leaves nothing behind', () => {
  const hinted: Scenario = { ...scenario, hint: 'Bấm Xóa' }
  expect(edited(({ form }) => (form.hint = ' Bấm Xóa '))).toEqual({
    ok: true,
    scenario: { ...hinted, id: 'draft' },
  })
  const form = toForm(hinted, scenario.id)
  expect(checkForm(form, endpoints)).toEqual({ ok: true, scenario: hinted })
  const cleared = checkForm({ ...form, hint: ' ' }, endpoints)
  expect(cleared.ok && Object.keys(cleared.scenario)).not.toContain('hint')
})

test('a turn can stay until the person does something', () => {
  const made = edited(({ failure }) => (failure.untilAction = true))
  if (!made.ok) throw new Error('should be valid')
  expect(made.scenario.rules[1]?.responses[0]).toMatchObject({ status: 500, untilAction: true })
  expect(checkForm(toForm(made.scenario, 'draft'), endpoints)).toEqual(made)
})

test('keeps falsy bodies, string ids and rules without params', () => {
  const rows = [{ id: 'a' }, { id: 7 }]
  const other: Scenario = {
    ...scenario,
    fixtures: { users: rows },
    rules: [
      {
        endpoint: 'users.list',
        responses: [null, 0, false, ''].map((body) => ({ status: 200, delayMs: 5, body })),
        afterLast: 'block',
      },
      ...rows.map(({ id }) => ({
        endpoint: 'users.delete',
        params: { id: String(id) },
        responses: [{ status: 204, delayMs: 0, remove: { fixture: 'users', id } }],
        afterLast: 'block' as const,
      })),
    ],
  }
  expect(checkForm(toForm(other, other.id), endpoints)).toEqual({ ok: true, scenario: other })
})

test('the row to remove follows the param', () => {
  const result = edited(({ deletes }) => {
    deletes.params = { id: ' 7 ' }
  })
  expect(result).toMatchObject({
    ok: true,
    scenario: {
      rules: [
        {},
        { params: { id: '7' }, responses: [{}, { remove: { fixture: 'users', id: 7 } }] },
      ],
    },
  })
})

test('without a param any row can be removed', () => {
  const result = edited(({ deletes }) => {
    deletes.params = {}
  })
  if (!result.ok) throw new Error(JSON.stringify(result.errors))
  expect(result.scenario.rules[1]).not.toHaveProperty('params')
  expect(result.scenario.rules[1]?.responses[1]?.remove).toEqual({ fixture: 'users' })
})

test('adding and updating survive the form, with or without an id in the rule', () => {
  const users = { fixture: 'users' }
  const rule = (endpoint: string, response: object, params?: object) => ({
    endpoint,
    ...(params && { params }),
    responses: [{ delayMs: 0, ...response }],
    afterLast: 'repeatLast',
  })
  const parsed = parseScenario(
    {
      ...scenario,
      rules: [
        rule('users.create', { status: 201, add: users }),
        rule('users.update', { status: 200, update: users }, { id: '7' }),
        rule('users.delete', { status: 204, remove: users }, { id: '7' }),
      ],
    },
    endpoints,
  )
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors))
  expect(checkForm(toForm(parsed.scenario, scenario.id), endpoints)).toEqual(parsed)
})

test('a POST that changes a row still does after an edit', () => {
  const lock = { 'users.lock': { method: 'POST', path: '/api/users/:id/lock' } } as const
  const rule = {
    endpoint: 'users.lock',
    responses: [{ status: 200, delayMs: 0, update: { fixture: 'users' } }],
    afterLast: 'repeatLast' as const,
  }
  const locking: Scenario = { ...scenario, rules: [...scenario.rules, rule] }
  expect(checkForm(toForm(locking, scenario.id), { ...endpoints, ...lock })).toEqual({
    ok: true,
    scenario: locking,
  })
})

test('suggests the list that is shown at the most similar path', () => {
  const form = toForm(scenario, 'draft')
  const teams = newRule('teams.list')
  teams.responses = [{ ...newResponse(), status: '200', content: 'fixture:teams' }]
  form.rules.unshift(teams)
  form.fixtures = { teams: { text: '[]', rows: [] }, ...form.fixtures }
  expect(listFor(form, endpoints, 'users.create')).toBe('users')
  expect(listFor(form, endpoints, 'users.delete')).toBe('users')
  expect(listFor(form, endpoints, 'teams.create')).toBe('teams')
  form.rules = []
  expect(listFor(form, endpoints, 'login')).toBe('teams')
  form.fixtures = {}
  expect(listFor(form, endpoints, 'login')).toBeUndefined()
})

test.each<[string, Parameters<typeof edited>[0], Record<string, string>]>([
  [
    'numbers',
    ({ page, failure }) => {
      page.status = ''
      failure.status = '5xx'
      failure.delayMs = '10001'
    },
    {
      'rules[0].responses[0].status': 'Thiếu trường bắt buộc.',
      'rules[1].responses[0].status': 'Phải là số.',
      'rules[1].responses[0].delayMs': 'Phải không quá 10000.',
    },
  ],
  [
    'a query without a value',
    ({ list, deletes }) => {
      list.query = 'page'
      deletes.query = '=2'
    },
    {
      'rules[0].query': expect.stringContaining('ví dụ page=2') as string,
      'rules[0].query.page': 'Phải dài ít nhất 1 ký tự.',
      'rules[1].query': expect.stringContaining('ví dụ page=2') as string,
    },
  ],
  [
    'body syntax',
    ({ failure }) => {
      failure.body = '{\n  "code": }'
    },
    { 'rules[1].responses[0].body': 'JSON sai ở dòng 2, cột 11.' },
  ],
  [
    'an empty body',
    ({ failure }) => {
      failure.body = ' '
    },
    { 'rules[1].responses[0].body': 'Chưa nhập JSON.' },
  ],
  [
    'a body on 204',
    ({ success }) => {
      success.content = 'body'
    },
    { 'rules[1].responses[1].body': 'Phản hồi 204 không được có nội dung.' },
  ],
  [
    'removing with another status',
    ({ success }) => {
      success.status = '500'
    },
    {
      'rules[1].responses[1].remove':
        'Chỉ dùng được với phản hồi thành công (2xx) của endpoint DELETE.',
    },
  ],
  [
    'removing a row that is gone',
    ({ form, users }) => {
      form.fixtures.users = editFixture('[{ "id": 7 }]', users)
    },
    { 'rules[1].responses[1].remove.id': 'Fixture "users" không có ID này.' },
  ],
  [
    'a duplicate id',
    ({ form, users }) => {
      form.fixtures.users = editFixture('[{ "id": 42 }, { "id": 42 }]', users)
    },
    { 'fixtures.users[1].id': 'ID 42 bị trùng.' },
  ],
  [
    'data that is not a list',
    ({ form, users }) => {
      form.fixtures.users = editFixture('{}', users)
    },
    { 'fixtures.users': 'Phải là một danh sách.' },
  ],
  [
    'half-typed data, without errors about its rows',
    ({ form, users }) => {
      form.fixtures.users = editFixture('[{ "id": 42 }', users)
    },
    { 'fixtures.users': 'JSON thiếu phần cuối.' },
  ],
  [
    'too much data',
    ({ failure }) => {
      failure.body = JSON.stringify('x'.repeat(5 * 1024 * 1024))
    },
    { '': 'File lớn hơn 5 MB.' },
  ],
  [
    'data nested too deep',
    ({ failure }) => {
      failure.body = '['.repeat(100_000) + ']'.repeat(100_000)
    },
    { '': 'Dữ liệu lồng nhau quá sâu.' },
  ],
  [
    'nothing left',
    ({ form }) => {
      form.name = ' '
      form.rules = []
    },
    { name: 'Phải dài ít nhất 1 ký tự.', rules: 'Phải có ít nhất 1 phần tử.' },
  ],
])('points at the field: %s', (_, change, expected) => {
  expect(errorsOf(change)).toEqual(expected)
})

test('a new turn is valid as it is', () => {
  const result = edited(({ list }) => list.responses.push(newResponse()))
  expect(result.ok).toBe(true)
})

test.each([
  ['[1, 2,]', 'dòng 1, cột 7'],
  ['{\n  a: 1\n}', 'dòng 2, cột 3'],
  ['{\n  "a": 1\n  "b": 2\n}', 'dòng 3, cột 3'],
  ['[1] x', 'dòng 1, cột 5'],
  ["['a']", 'dòng 1, cột 2'],
  [`[\n${'  { "id": 1 },\n'.repeat(2000)}  { "id": x }\n]`, 'dòng 2002, cột 11'],
  ['{ "a": { "b": [] ] }', 'dòng 1, cột 18'],
  ['{ "a": [1, {}], "b" 2 }', 'dòng 1, cột 21'],
  ['["a\nb"]', 'dòng 1, cột 2'],
  ['[01]', 'dòng 1, cột 3'],
  ['["a', 'thiếu phần cuối'],
  ['{ "a": [1, tr', 'thiếu phần cuối'],
  ['{ "a": "x\\', 'thiếu phần cuối'],
  ['{ "a": [{}, -', 'thiếu phần cuối'],
])('says where JSON is wrong: %#', (text, place) => {
  const errors = errorsOf(({ failure }) => {
    failure.body = text
  })
  expect(errors['rules[1].responses[0].body']).toContain(place)
})
