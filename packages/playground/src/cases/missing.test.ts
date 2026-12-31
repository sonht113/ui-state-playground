import { expect, test } from 'vitest'
import { missingFrom } from './missing.ts'
import { parseCases } from './parse.ts'

const sheetOf = (...rows: string[][]) =>
  parseCases(
    [['Mã', 'Tên', 'Các bước', 'Kết quả mong đợi'], ...rows]
      .map((row) => row.join('\t'))
      .join('\n'),
  ).cases
const row = (code: string, title: string) => [code, title, '1. Mở', 'Hiện đúng']
const answerOf = (...headings: string[]) =>
  headings.map((heading) => `## ${heading}\nBước:\n1. Mở\nAPI:\n- GET /users: rỗng\n`).join('\n')
const check = (sheet: ReturnType<typeof sheetOf>, answer: string) => {
  const { total, missing, cut } = missingFrom(sheet, parseCases(answer).cases)
  return { total, missing: missing.map(({ code }) => code), cut: cut?.code }
}
const coded = sheetOf(
  row('TC-001', 'A'),
  row('TC-002', 'B'),
  row('TC-003', 'C'),
  row('TC-004', 'D'),
)

test('says which ones an answer does not have', () => {
  expect(check(coded, answerOf('TC-001: A', 'TC-002: B'))).toEqual({
    total: 4,
    missing: ['TC-003', 'TC-004'],
    cut: undefined,
  })
  expect(check(coded, answerOf('TC-001: A', 'TC-003: C', 'TC-004: D')).missing).toEqual(['TC-002'])
  expect(check(coded, '').missing).toHaveLength(4)
})

test.each([
  ['the same codes', answerOf('TC-001: A', 'TC-002: B', 'TC-003: C', 'TC-004: D')],
  ['codes in another form', answerOf('tc_1: x', 'TC2: x', 'TC 003: x', 'TC-4: x')],
  ['other codes with the same titles', answerOf('X-10: A', 'X-20: b', 'X-30: C', 'X-40: D')],
  ['another order', answerOf('TC-004: D', 'TC-003: C', 'TC-002: B', 'TC-001: A')],
  ['nothing in common but the number', answerOf('Q-91: w', 'Q-92: x', 'Q-93: y', 'Q-94: z')],
])('an answer with %s has them all', (_, answer) => {
  expect(check(coded, answer).missing).toEqual([])
})

test('a sheet without codes, or with numbers only, goes by what the AI was asked to write', () => {
  const plain = sheetOf(row('', 'A'), row('', 'B'), row('', 'C'))
  expect(check(plain, answerOf('TC-001: Một', 'TC-002: Hai')).missing).toEqual(['TC-003'])
  const numbered = sheetOf(row('1', 'A'), row('2', 'B'), row('3', 'C'))
  expect(check(numbered, answerOf('TC-001: Một', '3: Ba')).missing).toEqual(['2'])
})

test('the name of a group is not a test case', () => {
  const sheet = sheetOf(
    ['', 'I. Đăng nhập', '', ''],
    row('', 'A'),
    ['', 'II. Danh sách'],
    row('', 'B'),
  )
  expect(check(sheet, answerOf('TC-001: A', 'TC-002: B'))).toMatchObject({ total: 2, missing: [] })
  // Without steps anywhere, a name is all there is.
  const names = sheetOf(['TC-1', 'A'], ['TC-2', 'B'])
  expect(check(names, answerOf('TC-1: A')).missing).toEqual(['TC-2'])
})

test('two rows with the same code need two answers', () => {
  const twice = sheetOf(row('TC-1', 'A'), row('TC-1', 'B'))
  expect(check(twice, answerOf('TC-1: A')).missing).toEqual(['TC-1'])
  expect(check(twice, answerOf('TC-1: A', 'TC-1: B')).missing).toEqual([])
})

test('notices when the last one was cut off', () => {
  const answer = `${answerOf('TC-001: A', 'TC-002: B')}\n## TC-003: C\nBước:\n1. M`
  expect(check(coded, answer)).toEqual({ total: 4, missing: ['TC-004'], cut: 'TC-003' })
  // Then it comes again, with the others.
  const both = `${answer}\n\n${answerOf('TC-003: C', 'TC-004: D')}`
  expect(check(coded, both)).toEqual({ total: 4, missing: [], cut: undefined })
  expect(parseCases(both)).toMatchObject({ cases: { length: 4 }, notes: [] })
})

test('a sheet that is used without an AI has nothing about APIs, and nothing is missing', () => {
  expect(missingFrom(coded, coded)).toEqual({ total: 4, missing: [] })
})
