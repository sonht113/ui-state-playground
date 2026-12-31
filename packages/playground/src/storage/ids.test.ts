import { expect, test } from 'vitest'
import { idFrom, isSame } from './ids.ts'

test.each([
  ['Đơn hàng bị hủy (lần 2)', 'don-hang-bi-huy-lan-2'],
  ['  Lỗi 500!  ', 'loi-500'],
  ['空のリスト', 'kich-ban'],
  [`${'a'.repeat(49)} b`, 'a'.repeat(49)],
])('id from the name %s', (name, id) => expect(idFrom(name)).toBe(id))

test.each<[unknown, unknown, boolean]>([
  [{ a: 1, b: { c: [1, null] } }, { b: { c: [1, null] }, a: 1 }, true],
  [{ a: 1, b: undefined }, { a: 1 }, true],
  [{ a: 1 }, { a: 1, b: null }, false],
  [{ a: 1 }, { b: 1 }, false],
  [[1, 2], [2, 1], false],
  [[], {}, false],
  [[1], [1, 2], false],
  [null, {}, false],
  ['1', 1, false],
])('%j and %j are the same: %s', (a, b, same) => {
  expect(isSame(a, b)).toBe(same)
  expect(isSame(b, a)).toBe(same)
})
