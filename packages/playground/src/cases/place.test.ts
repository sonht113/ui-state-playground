import { expect, test } from 'vitest'
import { addressOf, isSamePage } from './place.ts'

test.each([
  ['/users', '/users', '/', true],
  ['/users', '/admin/users', '/admin/', true],
  ['/admin/users', '/admin/users', '/admin/', true],
  ['/users', '/#/users', '/', true],
  ['/', '/admin/', '/admin/', true],
  ['/', '/admin', '/admin/', true],
  ['/users', '/users/:id', '/', false],
  ['', '/', '/', false],
])('compares %s with %s under %s', (wanted, page, base, same) =>
  expect(isSamePage(wanted, page, base)).toBe(same),
)

test.each([
  ['/users', '/', '/', '/users'],
  ['/users', '/admin/', '/admin/', '/admin/users'],
  ['/admin/users', '/admin/', '/admin/', '/admin/users'],
  ['/users', '/', '/#/', '/#/users'],
  ['/users/:id', '/', '/', undefined],
  ['', '/', '/', undefined],
])('opens %s under %s from %s', (page, base, current, address) =>
  expect(addressOf(page, base, current)).toBe(address),
)
