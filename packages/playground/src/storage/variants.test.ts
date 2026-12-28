import { type Endpoints, parseScenario, type Scenario } from '@ui-state-playground/contracts'
import { expect, test } from 'vitest'
import { originOf, VARIANTS, type Variant, variantOf } from './variants.ts'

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

test.each(Object.keys(VARIANTS) as Variant[])('%s is a valid scenario', (kind) => {
  expect(parseScenario(variantOf(scenario, kind), endpoints)).toMatchObject({ ok: true })
})

test('each one does what its name says', () => {
  expect(variantOf(scenario, 'empty')).toMatchObject({ fixtures: { users: [] } })
  expect(turns(variantOf(scenario, 'empty'))).toEqual([[200]])
  expect(variantOf(scenario, 'slow')?.rules[0]?.responses[0]?.delayMs).toBe(3000)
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
  expect(originOf(made, find)).toBe(original)
  expect(originOf(original, find)).toBe(original)
  // The original was deleted.
  expect(originOf(made, () => undefined)).toBe(made)
})

test('no empty variant when only deletes are left', () => {
  const onlyDelete = { ...scenario, rules: scenario.rules.slice(1) }
  expect(variantOf(onlyDelete, 'empty')).toBeUndefined()
})
