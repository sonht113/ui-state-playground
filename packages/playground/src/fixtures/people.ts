import type { Faker } from '@faker-js/faker'
import { SCENARIO_LIMITS, type FixtureRow } from '@ui-state-playground/contracts'

/** One made-up person. The app turns it into a row of its own shape. */
export type Person = {
  /** Counts from 1. */
  id: number
  name: string
  /** Always under the reserved domain test.example. */
  email: string
  /** A small image as a data URL, so showing it sends no request. */
  avatar: string | null
  /** ISO time in the two years before 2026. */
  createdAt: string
}

/** Lets the editor fill a fixture with made-up people. */
export type PeopleConfig = {
  fixture: string
  toRow: (person: Person) => FixtureRow
}

export const LOCALES = { ja: 'Tiếng Nhật', vi: 'Tiếng Việt', en: 'Tiếng Anh' } as const
export type Locale = keyof typeof LOCALES

export type PeopleOptions = {
  locale: Locale
  count: number
  withoutAvatar: number
  longNames: number
  seed: number
}

/** Names count as long from here. Ordinary ones stay well below. */
export const LONG_NAME = 40

const REF_DATE = '2026-01-01T00:00:00.000Z'
const MAX_SEED = 2 ** 31 - 1
const COLORS = ['%236d28d9', '%230f766e', '%23b45309', '%23be185d', '%231d4ed8']

// Loaded on first use, because most sessions never generate anything.
const load: Record<Locale, () => Promise<{ faker: Faker }>> = {
  ja: () => import('@faker-js/faker/locale/ja'),
  vi: () => import('@faker-js/faker/locale/vi'),
  en: () => import('@faker-js/faker/locale/en'),
}

export type PeopleErrors = Partial<Record<keyof PeopleOptions, string>>

export function checkPeople(options: PeopleOptions): PeopleErrors {
  const { count } = options
  const errors: PeopleErrors = {}
  const whole = (
    name: 'count' | 'withoutAvatar' | 'longNames' | 'seed',
    min: number,
    max: number,
  ) => {
    const value = options[name]
    if (!Number.isInteger(value) || value < min || value > max) {
      errors[name] = `Phải là số nguyên từ ${min} đến ${max}.`
    }
  }
  whole('count', 1, SCENARIO_LIMITS.rows)
  const people = errors.count ? SCENARIO_LIMITS.rows : count
  whole('withoutAvatar', 0, people)
  whole('longNames', 0, people)
  whole('seed', 0, MAX_SEED)
  return errors
}

export const avatar = (id: number) =>
  `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 2 2'%3E%3Crect width='2' height='2' fill='${COLORS[id % COLORS.length]}'/%3E%3C/svg%3E`

/** The same options give the same people, as long as the Faker version stays the same. */
export async function generatePeople(options: PeopleOptions): Promise<Person[]> {
  const [problem] = Object.entries(checkPeople(options))
  if (problem) throw new Error(problem.join(': '))
  const { locale, count, withoutAvatar, longNames, seed } = options
  const { faker } = await load[locale]()
  faker.seed(seed)

  const ids = Array.from({ length: count }, (_, index) => index + 1)
  const pick = (amount: number) => new Set(faker.helpers.shuffle(ids).slice(0, amount))
  const plain = pick(withoutAvatar)
  const long = pick(longNames)

  const name = () => {
    const [first, last] = [faker.person.firstName(), faker.person.lastName()]
    return locale === 'en' ? `${first} ${last}` : `${last} ${first}`
  }
  // Japanese is written without spaces, so a long name has no place to wrap.
  const longName = () => {
    const parts: string[] = []
    const join = () => parts.join(locale === 'ja' ? '' : ' ')
    while (join().length < LONG_NAME) parts.push(locale === 'ja' ? name().replace(' ', '') : name())
    return join()
  }

  return ids.map((id) => ({
    id,
    name: long.has(id) ? longName() : name(),
    email: `mock${id}@test.example`,
    avatar: plain.has(id) ? null : avatar(id),
    createdAt: faker.date.past({ years: 2, refDate: REF_DATE }).toISOString(),
  }))
}
