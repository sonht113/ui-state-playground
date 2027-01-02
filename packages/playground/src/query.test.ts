import { expect, test } from 'vitest'
import { describeQuery, fromQueryText, noteQuery, queryChoices, toQueryText } from './query.ts'

test.each([
  ['page=2', { page: '2' }],
  ['page=2&q=màn hình', { page: '2', q: 'màn hình' }],
  ['q=a%26b%3Dc%2Bd%25', { q: 'a&b=c+d%' }],
  ['status[]=new', { 'status[]': 'new' }],
])('%s is read and written the same way', (text, query) => {
  expect(fromQueryText(text)).toEqual(query)
  expect(toQueryText(query)).toBe(text)
})

test('takes what was copied from an address', () => {
  expect(fromQueryText(' ?page=2&q=m%C3%A0n+h%C3%ACnh ')).toEqual({ page: '2', q: 'màn hình' })
  expect(fromQueryText('')).toEqual({})
  expect(describeQuery({ page: '2', q: '*' })).toBe('page=2, q bất kỳ')
})

test('offers what the app sent, and any value of the same name', () => {
  const sent = (...all: string[]) =>
    all.reduce<readonly string[]>((known, text) => noteQuery(known, new URLSearchParams(text)), [])
  expect(queryChoices([])).toEqual([])
  expect(queryChoices(sent('page=1&q=', 'page=2&q=an', 'page=2'))).toEqual([
    'page=1',
    'page=2',
    'page=*',
    'q=an',
    'q=*',
  ])
  // While somebody types, the last ones matter.
  const typed = sent('page=1', 'q=m', 'q=mà', 'q=màn', 'q=màn h', 'q=màn hì', 'q=màn hình')
  expect(typed).toEqual(['page=1', 'q=mà', 'q=màn', 'q=màn h', 'q=màn hì', 'q=màn hình'])
  expect(sent(`token=${'x'.repeat(201)}`)).toEqual([])
  // Nothing new, so nobody has to draw it again.
  expect(noteQuery(typed, new URLSearchParams('page=1'))).toBe(typed)
  // From a test case.
  expect(queryChoices(['page=2&q=*', 'q=*'])).toEqual(['page=2&q=*', 'q=*'])
})
