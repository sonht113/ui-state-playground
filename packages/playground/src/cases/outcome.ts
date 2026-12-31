import { NETWORK_ERROR, SCENARIO_LIMITS, type Status } from '@ui-state-playground/contracts'

/** One answer of an API, as a test case says it in words. */
export type Outcome = {
  status?: Status
  /** How many rows a list has. */
  rows?: number
  delayMs?: number
}

/** Lower case without accents, so that `Rỗng` and `rong` are the same. */
export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

const STATUS_WORDS: [RegExp, Status][] = [
  [/mat mang|mat ket noi|khong co mang|offline|network/, NETWORK_ERROR],
  [/chua dang nhap|het phien|unauthorized/, 401],
  [/khong co quyen|khong duoc phep|forbidden/, 403],
  [/khong tim thay|khong ton tai|not found/, 404],
  [/loi (server|he thong|may chu)|server error/, 500],
]
const THEN = /\s*(?:->|→|⇒|\broi\b|\bsau do\b|\bthen\b)\s*/

/** Reads one part, for example `50 dòng, chậm 3 giây`. Undefined when none of it makes sense. */
function readOne(text: string): Outcome | undefined {
  const outcome: Outcome = {}
  const code = /(?:^|\b)(?:loi|error|http|ma|status)?\s*([2-5]\d\d)(?:\b|$)/.exec(
    text.replace(/\d+\s*(dong|ban ghi|rows?|items?|records?|ms|giay|s\b)/g, ''),
  )
  const word = STATUS_WORDS.find(([pattern]) => pattern.test(text))
  if (code) outcome.status = Number(code[1])
  else if (word) outcome.status = word[1]

  const count = /(\d+)\s*(dong|ban ghi|muc|rows?|items?|records?|件)/.exec(text)
  if (count) outcome.rows = Math.min(Number(count[1]), SCENARIO_LIMITS.rows)
  else if (/\brong\b|\bempty\b|khong co (du lieu|dong|ban ghi)|chua co/.test(text)) outcome.rows = 0

  const wait = /(\d+(?:[.,]\d+)?)\s*(ms|giay|s\b|sec)/.exec(text)
  if (wait) {
    const amount = Number(wait[1]?.replace(',', '.')) * (wait[2] === 'ms' ? 1 : 1000)
    outcome.delayMs = Math.min(Math.round(amount), SCENARIO_LIMITS.delayMs)
  } else if (/\bcham\b|\bslow\b|timeout|qua thoi gian/.test(text)) outcome.delayMs = 3000

  const isPlain = /thanh cong|binh thuong|\bduoc\b|\bok\b|success|normal|co du lieu/.test(text)
  return Object.keys(outcome).length || isPlain ? outcome : undefined
}

/** `lỗi 500 rồi thành công` is two answers, one after the other. */
export function readOutcomes(text: string): Outcome[] | undefined {
  const parts = plain(text).split(THEN).filter(Boolean).map(readOne)
  return parts.length && parts.every((part) => part !== undefined)
    ? parts.slice(0, SCENARIO_LIMITS.responses)
    : undefined
}

/** The words for the situations that the panel offers. */
export const SITUATIONS = {
  empty: 'rỗng',
  slow: 'chậm 3 giây',
  offline: 'mất mạng',
  error: 'lỗi 500',
  retry: 'lỗi 500 rồi thành công',
  forbidden: 'lỗi 403',
  missing: 'lỗi 404',
} as const
