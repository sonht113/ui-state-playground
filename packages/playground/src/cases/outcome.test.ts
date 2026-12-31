import { NETWORK_ERROR } from '@ui-state-playground/contracts'
import { expect, test } from 'vitest'
import { readOutcomes, SITUATIONS } from './outcome.ts'

test.each([
  ['thành công', [{}]],
  ['200', [{ status: 200 }]],
  ['rỗng', [{ rows: 0 }]],
  ['không có dữ liệu', [{ rows: 0 }]],
  ['50 dòng, chậm 1,5 giây', [{ rows: 50, delayMs: 1500 }]],
  ['500 dòng', [{ rows: 500 }]],
  ['lỗi 500', [{ status: 500 }]],
  ['Lỗi server', [{ status: 500 }]],
  ['không có quyền', [{ status: 403 }]],
  ['mất mạng', [{ status: NETWORK_ERROR }]],
  ['lỗi 500 rồi thành công', [{ status: 500 }, {}]],
  ['rỗng → 3 dòng', [{ rows: 0 }, { rows: 3 }]],
  ['hiện màu xanh', undefined],
  ['lỗi 500 rồi hiện màu xanh', undefined],
  [SITUATIONS.slow, [{ delayMs: 3000 }]],
])('reads “%s”', (text, outcomes) => expect(readOutcomes(text)).toEqual(outcomes))
