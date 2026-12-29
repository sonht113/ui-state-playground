import { expect, test } from 'vitest'
import { idFrom } from './ids.ts'

test.each([
  ['Đơn hàng bị hủy (lần 2)', 'don-hang-bi-huy-lan-2'],
  ['  Lỗi 500!  ', 'loi-500'],
  ['空のリスト', 'kich-ban'],
  [`${'a'.repeat(49)} b`, 'a'.repeat(49)],
])('id from the name %s', (name, id) => expect(idFrom(name)).toBe(id))
