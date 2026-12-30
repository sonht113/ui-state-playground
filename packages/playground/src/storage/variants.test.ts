import { parseScenario, type Endpoints, type Scenario } from '@ui-state-playground/contracts'
import { expect, test } from 'vitest'
import { describeHint, describeTags } from '../react/describe.ts'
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

const lists = { alias: 'users.list', label: 'Danh sách thành viên' }
const deletes = { alias: 'users.delete', label: 'l'.repeat(120) }

test.each(Object.keys(VARIANTS) as Variant[])('%s is a valid scenario', (kind) => {
  for (const only of [undefined, lists]) {
    expect(parseScenario(variantOf(scenario, kind, only), endpoints)).toMatchObject({ ok: true })
  }
  if (kind === 'empty') return
  expect(parseScenario(variantOf(scenario, kind, deletes), endpoints)).toMatchObject({ ok: true })
})

test('an empty list can still be added to', () => {
  const rule = { responses: [{ status: 204, delayMs: 0, remove: { fixture: 'users' } }] }
  const rules = scenario.rules.map((old, at) => (at === 1 ? { ...old, ...rule, params: {} } : old))
  expect(turns(variantOf({ ...scenario, rules }, 'empty'))).toEqual([[200], [204]])
})

test('each one does what its name says', () => {
  expect(variantOf(scenario, 'empty')).toMatchObject({ fixtures: { users: [] } })
  expect(turns(variantOf(scenario, 'empty'))).toEqual([[200]])
  expect(variantOf(scenario, 'slow')?.rules[0]?.responses[0]?.delayMs).toBe(3000)
  expect(turns(variantOf(scenario, 'offline'))).toEqual([['networkError'], ['networkError']])
  expect(turns(variantOf(scenario, 'error'))).toEqual([[500], [500]])
  expect(turns(variantOf(scenario, 'forbidden'))).toEqual([[403], [403]])
  expect(turns(variantOf(scenario, 'retry'))).toEqual([
    [500, 200],
    [500, 204],
  ])
})

test('a variant of a variant starts from the original again', () => {
  const original = { ...scenario, id: 'normal' }
  const made = variantOf(original, 'forbidden') as Scenario
  const find = (id: string) => [original, made].find((item) => item.id === id)
  const aliases = Object.keys(endpoints)
  expect(originOf(made, find, aliases)).toBe(original)
  expect(originOf(original, find, aliases)).toBe(original)
  // The original was deleted.
  expect(originOf(made, () => undefined, aliases)).toBe(made)

  const forOne = variantOf(original, 'error', deletes) as Scenario
  expect(forOne.id).toBe('normal-users-delete-error')
  expect(originOf(forOne, find, aliases)).toBe(original)
})

test('for one API the others answer as before', () => {
  const [list, remove] = scenario.rules
  expect(turns(variantOf(scenario, 'error', deletes))).toEqual([[200], [500]])
  expect(variantOf(scenario, 'slow', deletes)?.rules[0]).toEqual(list)
  expect(variantOf(scenario, 'retry', lists)?.rules[1]).toEqual(remove)

  // Both use the same rows, and only one of them may lose them.
  const taken = { ...scenario, fixtures: { ...scenario.fixtures, empty: [{ id: 1 }] } }
  expect(variantOf(taken, 'empty', lists)).toMatchObject({
    fixtures: { users: [{ id: 42 }], empty: [{ id: 1 }], empty2: [] },
    rules: [{ responses: [{ fixture: 'empty2' }] }, remove],
  })
  expect(variantOf(scenario, 'empty', deletes)).toBeUndefined()
})

test('no empty variant when only deletes are left', () => {
  const onlyDelete = { ...scenario, rules: scenario.rules.slice(1) }
  expect(variantOf(onlyDelete, 'empty')).toBeUndefined()
})

test('says which API to use when nobody wrote what to do', () => {
  const hinted = { ...scenario, hint: 'Bấm Xóa ở dòng Lan Hương.' }
  const hint = (kind: Variant, only?: typeof lists) =>
    describeHint(variantOf(hinted, kind, only)!, {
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
  const tags = (kind: Variant) => describeTags(variantOf(scenario, kind)!).map(({ text }) => text)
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
