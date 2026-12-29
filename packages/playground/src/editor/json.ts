const SPACE = /[ \t\n\r]*/y
const TOKEN =
  // eslint-disable-next-line no-control-regex -- JSON does not allow these inside a string.
  /[[\]{},:]|"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*"|true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y
// eslint-disable-next-line no-control-regex -- As above.
const OPEN_STRING = /^"(?:[^"\\\u0000-\u001f]|\\.)*\\?$/

const matchAt = (pattern: RegExp, text: string, index: number) => {
  pattern.lastIndex = index
  return pattern.exec(text)?.[0]
}

const isStarted = (token: string) =>
  OPEN_STRING.test(token) || ['true', 'false', 'null', '-1'].some((all) => all.startsWith(token))

/**
 * Index of the first token that cannot be there, or null when only the end is missing. For text
 * that `JSON.parse` refuses: its messages differ per browser and seldom say where.
 */
export function findJsonError(text: string): number | null {
  /** What closes each list and object that is still open. */
  const closers: string[] = []
  let expected: 'value' | 'key' | 'colon' | 'next' = 'value'
  /** Right after the opening bracket, where a list or object may end at once. */
  let isEmpty = false
  let index = 0
  while (true) {
    index += matchAt(SPACE, text, index)?.length ?? 0
    const token = matchAt(TOKEN, text, index)
    if (!token) return isStarted(text.slice(index)) ? null : index

    const closer = closers.at(-1)
    const isValue = /^["\w-]/.test(token)
    if (token === closer && (isEmpty || expected === 'next')) {
      closers.pop()
      expected = 'next'
    } else if (expected === 'value' && (token === '{' || token === '[')) {
      closers.push(token === '{' ? '}' : ']')
      expected = token === '{' ? 'key' : 'value'
      isEmpty = true
      index += 1
      continue
    } else if (expected === 'value' && isValue) expected = 'next'
    else if (expected === 'key' && token.startsWith('"')) expected = 'colon'
    else if (expected === 'colon' && token === ':') expected = 'value'
    else if (expected === 'next' && closer && token === ',') {
      expected = closer === '}' ? 'key' : 'value'
    } else return index
    isEmpty = false
    index += token.length
  }
}
