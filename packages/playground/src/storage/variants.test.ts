import { parseScenario, type Endpoints, type Scenario } from '@ui-state-playground/contracts'
import { expect, test } from 'vitest'
import { describeHint, describeTags } from '../react/describe.ts'
import { isSame } from './ids.ts'
import { originOf, variantOf, VARIANTS, type Variant } from './variants.ts'

const endpoints: Endpoints = {
  'users.list': { method: 'GET', path: '/api/users' },
  'users.delete': { method: 'DELETE', path: '/api/users/:id' },
}
const parsed = parseScenario(
  {
    version: 1,
    id: 'x'.repeat(64),
    name: 'n'.repeat(120),
    fixtures: { users: [{ id: 42 }] },
    rules: [
      {
        endpoint: 'users.list',
        responses: [{ status: 200, fixture: 'users' }],
        afterLast: 'repeatLast',
      },
      {
        endpoint: 'users.delete',
        params: { id: '42' },
        responses: Array.from({ length: 10 }, () => ({
          status: 204,
          remove: { fixture: 'users', id: 42 },
        })),
        afterLast: 'block',
      },
    ],
  },
  endpoints,
)
if (!parsed.ok) throw new Error('bad sample')
const { scenario } = parsed
const turns = (made: Scenario | undefined) =>
  made?.rules.map(({ responses }) => responses.slice(0, 2).map(({ status }) => status))

const api = { endpoints }
const lists = { alias: 'users.list', label: 'Danh sách thành viên' }
const deletes = { alias: 'users.delete', label: 'l'.repeat(120) }

test.each(Object.keys(VARIANTS) as Variant[])('%s is a valid scenario', (kind) => {
  for (const only of kind === 'missing' ? [] : [undefined, lists]) {
    expect(parseScenario(variantOf(scenario, kind, api, only), endpoints)).toMatchObject({
      ok: true,
    })
  }
  if (kind === 'empty') return
  expect(parseScenario(variantOf(scenario, kind, api, deletes), endpoints)).toMatchObject({
    ok: true,
  })
})

test('an empty list can still be added to', () => {
  const rule = { responses: [{ status: 204, delayMs: 0, remove: { fixture: 'users' } }] }
  const rules = scenario.rules.map((old, at) => (at === 1 ? { ...old, ...rule, params: {} } : old))
  expect(turns(variantOf({ ...scenario, rules }, 'empty', api))).toEqual([[200], [204]])
})

test('each one does what its name says', () => {
  expect(variantOf(scenario, 'empty', api)).toMatchObject({ fixtures: { users: [] } })
  expect(turns(variantOf(scenario, 'empty', api))).toEqual([[200]])
  expect(variantOf(scenario, 'slow', api)?.rules[0]?.responses[0]?.delayMs).toBe(3000)
  expect(turns(variantOf(scenario, 'offline', api))).toEqual([['networkError'], ['networkError']])
  expect(turns(variantOf(scenario, 'error', api))).toEqual([[500], [500]])
  expect(turns(variantOf(scenario, 'forbidden', api))).toEqual([[403], [403]])
  expect(turns(variantOf(scenario, 'retry', api))).toEqual([
    [500, 200],
    [500, 204],
  ])
})

test('a variant of a variant starts from the original again', () => {
  const original = { ...scenario, id: 'normal' }
  const made = variantOf(original, 'forbidden', api) as Scenario
  const find = (id: string) => [original, made].find((item) => item.id === id)
  const aliases = Object.keys(endpoints)
  expect(originOf(made, find, aliases)).toBe(original)
  expect(originOf(original, find, aliases)).toBe(original)
  // The original was deleted.
  expect(originOf(made, () => undefined, aliases)).toBe(made)

  const forOne = variantOf(original, 'error', api, deletes) as Scenario
  expect(forOne.id).toBe('normal-users-delete-error')
  expect(originOf(forOne, find, aliases)).toBe(original)
})

test('for one API the others answer as before', () => {
  const [list, remove] = scenario.rules
  expect(turns(variantOf(scenario, 'error', api, deletes))).toEqual([[200], [500]])
  expect(variantOf(scenario, 'slow', api, deletes)?.rules[0]).toEqual(list)
  expect(variantOf(scenario, 'retry', api, lists)?.rules[1]).toEqual(remove)

  // Both use the same rows, and only one of them may lose them.
  const taken = { ...scenario, fixtures: { ...scenario.fixtures, empty: [{ id: 1 }] } }
  expect(variantOf(taken, 'empty', api, lists)).toMatchObject({
    fixtures: { users: [{ id: 42 }], empty: [{ id: 1 }], empty2: [] },
    rules: [{ responses: [{ fixture: 'empty2' }] }, remove],
  })
  expect(variantOf(scenario, 'empty', api, deletes)).toBeUndefined()
})

test('for one page of a list the other pages answer as before', () => {
  const original = { ...scenario, id: 'normal', name: 'Bình thường' }
  const only = { ...lists, limits: { query: { page: '2' } } }
  const failing = variantOf(original, 'error', api, only) as Scenario
  expect(failing).toMatchObject({
    id: 'normal-only-page-2-users-list-error',
    name: 'Lỗi server 500: Danh sách thành viên, page=2 (Bình thường)',
  })
  expect(failing.rules.slice(0, 2)).toEqual(original.rules)
  expect(failing.rules[2]).toMatchObject({ query: { page: '2' }, responses: [{ status: 500 }] })
  expect(parseScenario(failing, endpoints)).toMatchObject({ ok: true })
  expect(describeHint(failing, endpoints)).toBe('Mở màn hình có “users.list” (page=2).')

  // Only that page loses its rows.
  expect(variantOf(original, 'empty', api, only)).toMatchObject({
    fixtures: { users: [{ id: 42 }], empty: [] },
    rules: [original.rules[0], original.rules[1], { responses: [{ fixture: 'empty' }] }],
  })
  // Made from one that has a rule for the page already.
  const again = variantOf(failing, 'slow', api, only)
  expect(again?.rules).toHaveLength(3)
  expect(again?.rules[2]).toMatchObject({ responses: [{ status: 200, delayMs: 3000 }] })

  const find = (id: string) => [original, failing].find((item) => item.id === id)
  expect(originOf(failing, find, Object.keys(endpoints))).toBe(original)
  const any = variantOf(original, 'retry', api, {
    ...lists,
    limits: { query: { q: '*' } },
  }) as Scenario
  expect(any.id).toBe('normal-only-q-any-users-list-retry')
  expect(originOf(any, find, Object.keys(endpoints))).toBe(original)
})

test('for one row the other rows answer as before', () => {
  const general = {
    endpoint: 'users.delete',
    responses: [{ status: 204, delayMs: 0, remove: { fixture: 'users' } }],
    afterLast: 'repeatLast' as const,
  }
  const [list, for42] = scenario.rules
  if (!list || !for42) throw new Error('bad sample')
  const original = { ...scenario, id: 'normal', rules: [list, for42, general] }
  const about = (id: string) => ({ ...deletes, label: 'Xóa', limits: { params: { id } } })
  const failing = variantOf(original, 'error', api, about('7')) as Scenario
  expect(failing.id).toBe('normal-only-id-7-users-delete-error')
  expect(failing.name).toContain('Lỗi server 500: Xóa, id=7')
  expect(failing.rules).toMatchObject([
    list,
    for42,
    general,
    { params: { id: '7' }, responses: [{ status: 500 }] },
  ])
  expect(parseScenario(failing, endpoints)).toMatchObject({ ok: true })
  // The rule for that row gives way.
  expect(variantOf(original, 'error', api, about('42'))?.rules).toHaveLength(3)

  // Without a rule for all rows, the one for 42 must not remove 42 in the name of 7.
  const narrow = { ...original, rules: [list, for42] }
  expect(variantOf(narrow, 'slow', api, about('7'))).toBeUndefined()
  expect(variantOf(narrow, 'slow', api, about('42'))?.rules).toHaveLength(2)
})

test('not found is only for an API that names a row, and an empty list only for lists', () => {
  expect(variantOf(scenario, 'missing', api)).toBeUndefined()
  expect(variantOf(scenario, 'missing', api, lists)).toBeUndefined()
  expect(turns(variantOf(scenario, 'missing', api, deletes))).toEqual([[200], [404]])

  const read = (path: `/${string}`) =>
    ({ endpoints: { 'users.list': { method: 'GET', path } } }) as const
  expect(variantOf(scenario, 'empty', read('/api/users/:id'), lists)).toBeUndefined()
  expect(variantOf(scenario, 'empty', read('/api/teams/:id/users'), lists)).toBeDefined()
  // Another scenario may answer it, but this one does not.
  expect(variantOf(scenario, 'error', api, { alias: 'other', label: '' })).toBeUndefined()
})

test('making one again gives what was saved, so it is not saved twice', () => {
  for (const kind of Object.keys(VARIANTS) as Variant[]) {
    const made = variantOf(scenario, kind, api, deletes)
    if (!made) continue
    const saved = parseScenario(JSON.parse(JSON.stringify(made)), endpoints)
    expect(saved.ok && isSame(saved.scenario, made), kind).toBe(true)
  }
})

test('an error that passes stays until the person tries again', () => {
  const [list] = variantOf(scenario, 'retry', api)?.rules ?? []
  expect(list?.responses.map(({ untilAction }) => untilAction)).toEqual([true, undefined])
})

test('what the app cannot do without keeps working, unless it is picked', () => {
  const withMe = {
    endpoints: { ...endpoints, me: { method: 'GET', path: '/api/me', essential: true } },
  } as const
  const me = { endpoint: 'me', responses: [{ status: 200, delayMs: 0, fixture: 'users' }] }
  const [list] = scenario.rules
  const parsed = parseScenario(
    { ...scenario, id: 'normal', rules: [list, { ...me, afterLast: 'repeatLast' }] },
    withMe.endpoints,
  )
  if (!parsed.ok) throw new Error('bad sample')
  const { scenario: normal } = parsed
  for (const kind of ['slow', 'offline', 'error', 'retry', 'forbidden'] as const) {
    expect(variantOf(normal, kind, withMe)?.rules[1]).toEqual(normal.rules[1])
  }
  expect(turns(variantOf(normal, 'error', withMe, { alias: 'me', label: 'me' }))).toEqual([
    [200],
    [500],
  ])
  // Both read the same rows, and only the list loses them.
  const empty = variantOf(normal, 'empty', withMe)
  expect(empty).toMatchObject({
    fixtures: { users: [], kept: [{ id: 42 }] },
    rules: [{ responses: [{ fixture: 'users' }] }, { responses: [{ fixture: 'kept' }] }],
  })
  expect(parseScenario(empty, withMe.endpoints)).toMatchObject({ ok: true })
  expect(variantOf({ ...normal, rules: normal.rules.slice(1) }, 'error', withMe)).toBeUndefined()
  // Opening any screen still shows it.
  expect(describeHint(variantOf(normal, 'error', withMe)!, withMe.endpoints)).toBeUndefined()
})

test('no empty variant when only deletes are left', () => {
  const onlyDelete = { ...scenario, rules: scenario.rules.slice(1) }
  expect(variantOf(onlyDelete, 'empty', api)).toBeUndefined()
})

test('says which API to use when nobody wrote what to do', () => {
  const hinted = { ...scenario, hint: 'Bấm Xóa ở dòng Lan Hương.' }
  const hint = (kind: Variant, only?: typeof lists) =>
    describeHint(variantOf(hinted, kind, api, only)!, {
      ...endpoints,
      'users.delete': { method: 'DELETE', path: '/api/users/:id', label: 'Xóa thành viên' },
    })
  expect(describeHint(hinted, endpoints)).toBe('Bấm Xóa ở dòng Lan Hương.')
  // What was written is about the original.
  expect(hint('error', deletes)).toBe('Dùng chức năng “Xóa thành viên” (id 42).')
  expect(hint('slow', lists)).toBe('Mở màn hình có “users.list”.')
  // Any screen shows these.
  expect(hint('error')).toBeUndefined()
  expect(describeHint(scenario, endpoints)).toBeUndefined()
})

test('the list says what each one does', () => {
  const tags = (kind: Variant) =>
    describeTags(variantOf(scenario, kind, api)!).map(({ text }) => text)
  expect(tags('empty')).toEqual(['rỗng'])
  expect(tags('slow')).toEqual(['chờ 3 giây'])
  expect(tags('offline')).toEqual(['mất mạng'])
  expect(tags('error')).toEqual(['lỗi 500'])
  expect(tags('forbidden')).toEqual(['không có quyền'])
  expect(tags('retry')[0]).toBe('lỗi 500 rồi được')
})

test.each([
  [[500, 500, 204], '2 lần lỗi 500 rồi được'],
  [[200, 200, 404], '2 lần được rồi không tìm thấy'],
  [['networkError', 401, 200], 'mất mạng rồi chưa đăng nhập rồi được'],
  [[409, 409], 'lỗi 409'],
] as const)('%j reads as "%s" in the list', (statuses, text) => {
  const responses = statuses.map((status) => ({ status, delayMs: 0 }))
  const [rule] = scenario.rules
  expect(describeTags({ ...scenario, rules: [{ ...rule!, responses }] })[0]?.text).toBe(text)
})
