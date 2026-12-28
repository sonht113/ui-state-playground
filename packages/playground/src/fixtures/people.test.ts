import { SCENARIO_LIMITS } from '@ui-state-playground/contracts'
import { expect, test } from 'vitest'
import { toUser } from '../../../../apps/pilot/src/people.ts'
import { checkPeople, generatePeople, LONG_NAME, type PeopleOptions } from './people.ts'

const options: PeopleOptions = {
  locale: 'ja',
  count: 50,
  withoutAvatar: 10,
  longNames: 3,
  seed: 7,
}
const long = ({ name }: { name: string }) => name.length >= LONG_NAME

test.each(['ja', 'vi', 'en'] as const)('makes exactly what was asked for in %s', async (locale) => {
  const people = await generatePeople({ ...options, locale })
  expect(people.map(({ id }) => id)).toEqual(Array.from({ length: 50 }, (_, index) => index + 1))
  expect(people.filter(({ avatar }) => avatar === null)).toHaveLength(10)
  expect(people.filter(long)).toHaveLength(3)
  for (const { email, avatar, createdAt } of people) {
    expect(email).toMatch(/@test\.example$/)
    expect(avatar ?? 'data:').toMatch(/^data:/)
    expect(createdAt >= '2024-01-01' && createdAt < '2026-01-02').toBe(true)
  }
})

// Fails when Faker changes its data. Update with `pnpm test -u` and review the new names.
test('the same options give the rows kept in the sixth scenario of the pilot', async () => {
  const text = async () => {
    const rows = (await generatePeople(options)).map(toUser)
    return `${JSON.stringify(rows, null, 2)}\n`
  }
  const first = await text()
  await generatePeople({ ...options, locale: 'vi', seed: 9 })
  expect(await text()).toBe(first)
  await expect(first).toMatchFileSnapshot('../../../../apps/pilot/src/japanese-users.json')
  expect(JSON.stringify((await generatePeople({ ...options, seed: 8 })).map(toUser))).not.toBe(
    JSON.stringify(JSON.parse(first)),
  )
})

test('all or none can be special, up to the row limit', async () => {
  const count = SCENARIO_LIMITS.rows
  const all = await generatePeople({ ...options, count, withoutAvatar: count, longNames: count })
  expect(all.filter((person) => long(person) && person.avatar === null)).toHaveLength(count)
  const none = await generatePeople({ ...options, count, withoutAvatar: 0, longNames: 0 })
  expect(none.filter((person) => long(person) || person.avatar === null)).toHaveLength(0)
})

test('names the option that is wrong', async () => {
  const wrong = { ...options, count: 5, withoutAvatar: 6, longNames: 1.5, seed: Number.NaN }
  expect(checkPeople(options)).toEqual({})
  expect(checkPeople(wrong)).toEqual({
    withoutAvatar: 'Phải là số nguyên từ 0 đến 5.',
    longNames: 'Phải là số nguyên từ 0 đến 5.',
    seed: 'Phải là số nguyên từ 0 đến 2147483647.',
  })
  expect(Object.keys(checkPeople({ ...options, count: 1001 }))).toEqual(['count'])
  await expect(generatePeople(wrong)).rejects.toThrow('withoutAvatar')
})
