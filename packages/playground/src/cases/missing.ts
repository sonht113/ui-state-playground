import { plain } from './outcome.ts'
import { isBare, type TestCase } from './parse.ts'

export type Named = Pick<TestCase, 'code' | 'title'>
export type Missing = {
  /** How many test cases the sheet has. */
  total: number
  missing: Named[]
  /** The last one of the answer, when the AI stopped in the middle of it. */
  cut?: Named
}

/** The same for `TC-1`, `tc_001` and `TC001`. */
const codeOf = (code: string) =>
  plain(code)
    .replace(/[\s_.-]+/g, '-')
    .replace(/(\p{L})(?=\d)/gu, '$1-')
    .replace(/0*(\d+)/g, '$1')
const hasLetter = (text: string) => /\p{L}/u.test(text)

/**
 * The test cases of a sheet that an answer does not have. An AI stops when its answer gets too
 * long, and with many test cases nobody would notice.
 */
export function missingFrom(sheet: readonly TestCase[], answer: readonly TestCase[]): Missing {
  // The name of a group, on a row of its own.
  const isFull = sheet.some(({ steps, expected }) => steps || expected)
  const isGroup = ({ code, steps, expected, before }: TestCase) =>
    isFull && !hasLetter(code) && !steps && !expected && !before
  const wanted = sheet
    .filter((test) => !isGroup(test))
    .map(({ code, title }, at) => {
      // Without a code of its own, an AI numbers it.
      const number = Number(code) || at + 1
      return {
        named: { code: code || `TC-${String(number).padStart(3, '0')}`, title },
        fits: hasLetter(code)
          ? (other: Named) => codeOf(other.code) === codeOf(code)
          : (other: Named) => Number(/\d+$/.exec(other.code)?.[0]) === number,
      }
    })
  const total = wanted.length

  const last = answer.at(-1)
  const isCut = !!last && isBare(last) && answer.some((test) => !isBare(test))
  const given = new Set(isCut ? answer.slice(0, -1) : answer)
  const { size } = given
  /** Each one of the answer is there for one of the sheet. */
  const leave = (
    rows: typeof wanted,
    isSame: (row: (typeof wanted)[number], other: Named) => boolean,
  ) =>
    rows.filter((row) => {
      const found = [...given].find((other) => isSame(row, other))
      return !found || !given.delete(found)
    })
  const isTitled = ({ named }: (typeof wanted)[number], other: Named) =>
    plain(named.title) === plain(other.title)
  let rows = leave(
    leave(wanted, ({ fits }, other) => fits(other)),
    isTitled,
  )
  // With other codes and other titles, only their number says something.
  if (given.size === size) rows = rows.slice(size)

  const cut = isCut ? rows.find((row) => row.fits(last) || isTitled(row, last)) : undefined
  return {
    total,
    missing: rows.filter((row) => row !== cut).map(({ named }) => named),
    ...(cut && { cut: cut.named }),
  }
}
