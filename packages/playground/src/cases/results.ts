import type { CaseItem } from '../storage/files.ts'

const RESULTS = { passed: 'Đạt', failed: 'Không đạt' } as const
const time = new Intl.DateTimeFormat('vi', { dateStyle: 'short', timeStyle: 'short' })

/** A cell with a line break or a quote needs quotes around it. A `=` would start a formula. */
const cell = (text: string) => {
  const safe = /^[=+@-]/.test(text) ? `'${text}` : text
  return /[\t\n"]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

/** Rows to paste into a spreadsheet, in the order the test cases came in. */
export const toResultText = (cases: readonly CaseItem[]) =>
  [
    ['Mã', 'Tên', 'Kết quả', 'Lúc'],
    ...cases.map(({ code, title, result }) => [
      code,
      title,
      result ? RESULTS[result.status] : '',
      result ? time.format(result.at) : '',
    ]),
  ]
    .map((row) => row.map(cell).join('\t'))
    .join('\n')
