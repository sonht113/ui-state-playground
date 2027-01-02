import { expect, test } from 'vitest'
import {
  describeLimits,
  fromQueryText,
  limitsOf,
  noteQuery,
  noteRow,
  placeOf,
  queryChoices,
  rowChoices,
  toQueryText,
} from './limits.ts'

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
})

test('a choice is for a query or for a row', () => {
  expect(limitsOf('page=2&q=*')).toEqual({ query: { page: '2', q: '*' } })
  expect(describeLimits(limitsOf('page=2&q=*'))).toBe('page=2, q bất kỳ')
  expect(limitsOf(':id=42')).toEqual({ params: { id: '42' } })
  expect(describeLimits(limitsOf(':id=42'))).toBe('id=42')
})

const sent = (...all: string[]) =>
  all.reduce<readonly string[]>((known, text) => noteQuery(known, new URLSearchParams(text)), [])

test('offers what tells the requests of an app apart', () => {
  expect(queryChoices()).toEqual([])
  // So far this is every request.
  expect(queryChoices(sent('page=1&size=20'))).toEqual([])
  expect(queryChoices(sent('page=1&size=20', 'page=2&size=20'))).toEqual(['page=1', 'page=2'])
  // The first one came without it, so there are requests that have none.
  expect(queryChoices(sent('size=20', 'size=20&page=2&q='))).toEqual(['page=2', 'page=*'])
  expect(queryChoices(sent('', 'status=new&status=done'))).toEqual([
    'status=new',
    'status=done',
    'status=*',
  ])
})

test('while somebody types, the last ones matter', () => {
  const typed = sent('', 'q=m', 'q=mà', 'q=màn', 'q=màn h', 'q=màn hì', 'q=màn hình')
  expect(queryChoices(typed)).toEqual(['q=mà', 'q=màn', 'q=màn h', 'q=màn hì', 'q=màn hình', 'q=*'])
  expect(queryChoices(sent('', `token=${'x'.repeat(201)}`))).toEqual([])
  // Nothing new, so nobody has to draw it again.
  expect(noteQuery(typed, new URLSearchParams('q=m'))).toBe(typed)
  const many = Array.from({ length: 60 }, (_, page) => `page=${page}`)
  expect(sent(...many)).toHaveLength(50)
})

test('a row that one API was about can be chosen for the others', () => {
  expect(placeOf('/api/orders')).toBeUndefined()
  expect(placeOf('/api/orders/:id')).toBe('/api/orders/:')
  expect(placeOf('/api/orders/:orderId/cancel')).toBe('/api/orders/:')
  expect(placeOf('/api/teams/:team/users/:id')).toBe('/api/teams/:/users/:')
  const rows = { '/api/orders/:': noteRow(['7'], 'a b') }
  expect(rowChoices('/api/orders/:orderId/cancel', rows)).toEqual([':orderId=7', ':orderId=a b'])
  expect(rowChoices('/api/orders', rows)).toEqual([])
  expect(rowChoices('/api/users/:id', rows)).toEqual([])
})
