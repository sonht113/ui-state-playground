import { withoutIds } from '../pages.ts'
import { idFrom } from '../storage/ids.ts'
import { plain } from './outcome.ts'

/** How one API answers in a test case. Kept as text: the API file may be added later. */
export type CaseApi = {
  /** Method and path as written, for example `GET /users`. */
  call: string
  /** For example `lỗi 500 rồi thành công`. */
  text: string
  /** Rows, fields of rows, or the content of an error. */
  data?: unknown
}

export type TestCase = {
  /** Tells test cases apart. A new version of a test case has the same one. */
  key: string
  /** As the team writes it, for example `TC-012`. Empty when it has none. */
  code: string
  title: string
  /** Without ids, for example `/users/:id`. Empty when the text does not say. */
  page: string
  /** What the text calls the page, when that is not an address. */
  screen: string
  before: string
  steps: string
  expected: string
  /** Undefined when the text says nothing about APIs. Empty when nothing special happens. */
  apis?: CaseApi[]
  /** Why it needs the real API. */
  real?: string
}

/** Equal for two versions of a test case that say the same. */
export const contentOf = (test: TestCase) => {
  const { key, code, title, page, screen, before, steps, expected, apis, real } = test
  return JSON.stringify([key, code, title, page, screen, before, steps, expected, apis, real])
}

/** Says nothing about APIs. An AI was asked to do so for every test case. */
export const isBare = ({ apis, real }: Pick<TestCase, 'apis' | 'real'>) =>
  !apis && real === undefined

export type ParsedCases = {
  cases: TestCase[]
  /** What the person should know, for example rows that were left out. */
  notes: string[]
}

type Field = 'code' | 'title' | 'page' | 'before' | 'steps' | 'expected' | 'api' | 'ignored'

/** The names that teams use, in the order they are tried. */
const FIELDS: [Field, RegExp][] = [
  [
    'ignored',
    /^(ket qua thuc te|thuc te|actual|trang thai|status|do uu tien|muc do|priority|ghi chu|notes?|remarks?|nguoi|tester|ngay|date|loai|type|module|実績|備考|優先度|担当|結果$)/,
  ],
  ['expected', /^(ket qua )?(mong (doi|muon)|ky vong|expected|expect|期待)/],
  ['before', /^(tien )?(dieu kien|dk)|^pre-?condition|^precondition|^(前提|事前)/],
  [
    'steps',
    /^(cac |buoc |test )?(buoc|steps?|thao tac|cach (lam|test)|procedure|quy trinh)|^(手順|操作)/,
  ],
  ['page', /^(man hinh|trang|page|screen|url|duong dan|画面)/],
  ['api', /^(api|du lieu gia|mock)/],
  [
    'code',
    /^(id|ma|stt|no|tc|test ?case ?(id|no)|番号|項番)\b|^(ma|id) |^(#|no\.|番号|項番)$|^(tc|test ?case)[ _-]?(id|no)/,
  ],
  [
    'title',
    /^(ten|tieu de|title|test ?case|tinh huong|kich ban|mo ta|noi dung|muc dich|summary|description|name|項目|テスト|確認)/,
  ],
]
const fieldFor = (label: string) => {
  const text = plain(label.replace(/[*_`#]/g, ''))
  return text.length <= 40 ? FIELDS.find(([, pattern]) => pattern.test(text))?.[0] : undefined
}

const ID =
  /^\[?([\p{L}\d][\p{L}\d_./-]*\d[\w-]*|\d+|[A-Z]{1,8} \d+(?=\]?\s*[:：])|[A-Z]{2,}[-_][A-Z\d_-]+)\]?\s*(?:[:：.)|–—-]+\s*|\s+)(\S.*)$/u
const clean = (text: string) => text.replace(/\*\*|__|`/g, '').trim()

/** The address of a page inside a text, the way the panel writes it. */
export function pageIn(text: string): string {
  const [found = ''] = /(?:https?:\/\/[^\s/]+)?\/[^\s"'<>)\],;]*/.exec(text) ?? []
  const path = found.replace(/^https?:\/\/[^/]+/, '').replace(/[?].*$/, '')
  return withoutIds(path.replace(/\{[^}]*\}|:[a-zA-Z]\w*|<[^>]*>/g, ':id'))
}

// The colon of `/:id` does not end the address. What is searched for may hold spaces.
const CALL =
  /^(GET|POST|PUT|PATCH|DELETE)\s+(\S+?(?:\?[^:：→]*?)?)\s*(?:(?<!\/)[:：]|→|->|\s[-–—=]\s|$)\s*(.*)$/i

const needsReal = (text: string) => /api that|\breal\b|(server|backend) that/.test(plain(text))

/** Reads the part about APIs: one per line, each with its data below or behind it. */
function readApis(lines: readonly string[]): Pick<TestCase, 'apis' | 'real'> {
  const apis: CaseApi[] = []
  let open: string | null = null
  let real: string | undefined
  const attach = (text: string) => {
    try {
      const data: unknown = JSON.parse(text)
      const last = apis.at(-1)
      if (last) last.data = data
      return true
    } catch {
      return false
    }
  }
  for (const line of lines) {
    if (/^\s*```/.test(line)) continue
    if (open !== null || (apis.length && /^\s*[[{]/.test(line))) {
      open = `${open ?? ''}${line}\n`
      if (attach(open)) open = null
      continue
    }
    const text = clean(line.replace(/^\s*[-*+•]\s+/, ''))
    if (!text) continue
    const call = CALL.exec(text)
    if (!call) {
      if (needsReal(text)) {
        real = text.replace(/^[^:：(]*[:：(]\s*/, '').replace(/\)$/, '')
        if (real === text) real = ''
      }
      continue
    }
    const [, method = '', path = '', rest = ''] = call
    // The data may be on the same line. It can hold a colon and brackets of its own.
    const start = rest.search(/[[{]/)
    apis.push({
      call: `${method.toUpperCase()} ${path}`,
      text: (start < 0 ? rest : rest.slice(0, start)).replace(/[\s,:]+$/, ''),
    })
    if (start >= 0 && !attach(rest.slice(start))) open = `${rest.slice(start)}\n`
  }
  // What never became JSON is reported where it is used.
  const last = apis.at(-1)
  if (open !== null && last) last.text += ` ${open.trim()}`
  return real === undefined ? { apis } : { real }
}

type Draft = Partial<Record<Field, string[]>>

function finish(draft: Draft): Omit<TestCase, 'key'> | undefined {
  const text = (field: Field) =>
    (draft[field] ?? [])
      .join('\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .split('\n')
      .map(clean)
      .join('\n')
      .trim()
  // A sheet may number its rows and have codes as well.
  const codes = text('code').split('\n')
  const code = codes.find((item) => /\p{L}/u.test(item)) ?? codes[0] ?? ''
  const [title = '', ...more] = text('title').split('\n')
  const steps = text('steps')
  if (!title && !steps) return undefined
  const about = text('page')
  const page = pageIn(about)
  const lines = (draft.api ?? [])
    .join('\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .split('\n')
  // What people and an AI write when there is nothing to say.
  const some = (value: string) =>
    /^(khong( co)?|none|n\/?a|-+|なし)\.?$/.test(plain(value)) ? '' : value
  return {
    code,
    title: title || (steps.split('\n')[0] ?? ''),
    page,
    screen: page ? '' : about,
    before: [...more, some(text('before'))].filter(Boolean).join('\n'),
    steps,
    expected: text('expected'),
    // Also when empty, which says that every API answers as usual.
    ...(draft.api && readApis(lines)),
  }
}

/**
 * Text without the fence that an AI puts around its answer, and without what it says around it.
 * There are several when the answer was too long and went on in another one.
 */
function unwrap(text: string): string {
  const lines = text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
  const starts = lines.flatMap((line, at) =>
    /^\s*`{3,}\s*(md|markdown)\s*$/i.test(line) ? [at] : [],
  )
  const before = lines.slice(0, starts[0])
  const blocks = starts.map((start, index) => {
    const block = lines.slice(start + 1, starts[index + 1])
    const end = block.findLastIndex((line) => /^\s*`{3,}\s*$/.test(line))
    return end < 0 ? block : block.slice(0, end)
  })
  // The first part may have been copied without its fence.
  const isPart = !starts.length || before.some((line) => /^\s*#{2,}\s+\S/.test(line))
  return [...(isPart ? before : []), ...blocks.flat()].join('\n')
}

/**
 * Leaves out what comes again in a later answer: the same test case, or the start of one that was
 * cut off.
 */
const withoutRepeats = (found: readonly Omit<TestCase, 'key'>[]) =>
  found.filter((item, at) => {
    const again = item.code ? found.slice(at + 1).filter(({ code }) => code === item.code) : []
    return !again.some(
      (other) => (isBare(item) && !isBare(other)) || JSON.stringify(item) === JSON.stringify(other),
    )
  })

function readSections(text: string): Omit<TestCase, 'key'>[] {
  const lines = text.split('\n')
  const headingOf = (line: string) => /^\s*#{1,6}\s+(.+?)\s*#*$/.exec(line)?.[1]
  const headings = lines.flatMap((line) => {
    const heading = headingOf(line)
    return heading && !fieldFor(heading.replace(/[:：].*$/, '')) ? [clean(heading)] : []
  })
  const hasIds = headings.some((heading) => ID.test(heading))
  const startOf = (line: string) => {
    const heading = headingOf(line)
    if (heading) {
      const name = clean(heading)
      if (fieldFor(name.replace(/[:：].*$/, '')) && !ID.test(name)) return undefined
      if (hasIds) return ID.test(name) ? name : null
      return /^\s*##/.test(line) ? name : null
    }
    // Copied from a chat, where the marks of the headings are gone.
    const name = clean(line)
    return !headings.length && /^[A-Z]{1,8}[-_ ]?[\w-]*\d+\s*[:：]\s*\S/.test(name)
      ? name
      : undefined
  }

  const drafts: Draft[] = []
  let draft: Draft | null = null
  let field: Field | null = null
  for (const line of lines) {
    const start = field === 'api' && /^\s*[[{\]}"]/.test(line) ? undefined : startOf(line)
    if (start === null) {
      // The name of a group.
      draft = null
      continue
    }
    if (start !== undefined) {
      const [, code = '', title = start] = ID.exec(start) ?? []
      draft = { code: [code], title: [title] }
      drafts.push(draft)
      field = null
      continue
    }
    if (!draft) continue
    const bare = clean(line.replace(/^\s*(#{1,6}\s+|[-*+•]\s+)/, ''))
    const [, label, rest = ''] = /^([^:：]{1,40})[:：]\s*(.*)$/.exec(bare) ?? []
    const isCall = /^(GET|POST|PUT|PATCH|DELETE)\s/i.test(bare)
    const next = !isCall && (label ? fieldFor(label) : headingOf(line) && fieldFor(bare))
    // In the steps, `Trang: 2` can be something to type.
    const isNew = next && !(next === 'title' && field) && !/^\s*\d+[.)]/.test(line)
    if (isNew) {
      field = next
      // The data of an API may start on this line, so it is kept as it is.
      const raw = needsReal(label ?? '') ? line : line.replace(/^[^:：]*[:：]\s*/, '')
      const own = next === 'api' ? raw : rest
      draft[next] = [
        ...(next === 'title' ? [] : (draft[next] ?? [])),
        ...(label && own ? [own] : []),
      ]
    } else if (field) {
      draft[field] = [...(draft[field] ?? []), line]
    } else if (bare) {
      field = 'before'
      draft.before = [bare]
    }
  }
  return drafts.flatMap((item) => finish(item) ?? [])
}

/** Reads cells the way spreadsheets copy them: with quotes around text that has line breaks. */
export function readCells(text: string, separator: string): string[][] {
  const rows: string[][] = [[]]
  let cell = ''
  let quoted = false
  for (let at = 0; at < text.length; at++) {
    const letter = text.charAt(at)
    if (quoted) {
      if (letter !== '"') cell += letter
      else if (text[at + 1] === '"') {
        cell += '"'
        at++
      } else quoted = false
    } else if (letter === '"' && !cell) quoted = true
    else if (letter === separator || letter === '\n') {
      rows.at(-1)?.push(cell)
      cell = ''
      if (letter === '\n') rows.push([])
    } else cell += letter
  }
  rows.at(-1)?.push(cell)
  return rows.map((row) => row.map((item) => item.trim())).filter((row) => row.some(Boolean))
}

/** The cells of a table in Markdown, from a spreadsheet or from a CSV file. */
function cellsOf(text: string): string[][] | undefined {
  const lines = text.split('\n').filter((line) => line.trim())
  const isTable = lines.some((line) =>
    /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(line),
  )
  if (isTable) {
    return lines
      .filter((line) => line.includes('|') && !/^[\s|:-]+$/.test(line))
      .map((line) =>
        line
          .trim()
          .replace(/^\||\|$/g, '')
          .split(/(?<!\\)\|/)
          .map((cell) => cell.replaceAll('\\|', '|').trim()),
      )
  }
  if (text.includes('\t')) return readCells(text, '\t')
  const [first = ''] = lines
  return !/^\s*#/.test(first) && first.split(',').length > 2 ? readCells(text, ',') : undefined
}

function readTable(rows: readonly string[][]): Omit<TestCase, 'key'>[] | undefined {
  const headAt = rows.findIndex((row) => {
    const fields = new Set(row.flatMap((cell) => fieldFor(cell) ?? []))
    return (fields.has('title') || fields.has('steps')) && fields.size > 1
  })
  const head = rows[headAt]?.map(fieldFor)
  if (!head) return undefined
  const drafts: Draft[] = []
  for (const row of rows.slice(headAt + 1)) {
    const draft: Draft = {}
    row.forEach((cell, at) => {
      const field = head[at]
      if (field && cell) draft[field] = [...(draft[field] ?? []), cell]
    })
    const last = drafts.at(-1)
    const isNew = draft.code || draft.title
    if (isNew || !last) drafts.push(draft)
    // Merged cells: a test case with a row for each step.
    else
      for (const field of ['before', 'steps', 'expected', 'api'] as const)
        if (draft[field]) last[field] = [...(last[field] ?? []), ...draft[field]]
  }
  return drafts.flatMap((item) => finish(item) ?? [])
}

/** Reads test cases from the format of the panel, a table in Markdown, or cells of a spreadsheet. */
export function parseCases(input: string): ParsedCases {
  const text = unwrap(input)
  const cells = cellsOf(text)
  const table = cells && readTable(cells)
  const found = table ?? withoutRepeats(readSections(text))
  const notes: string[] = []
  if (!found.length && text.trim()) {
    notes.push(
      cells
        ? 'Không thấy dòng tiêu đề cột. Copy cả dòng có tên cột như Mã, Tên, Các bước, Kết quả mong đợi.'
        : 'Không thấy test case nào. Mỗi test case bắt đầu bằng một dòng như “## TC-001: Tên test case”.',
    )
  }
  const taken = new Set<string>()
  const repeated: string[] = []
  const cases = found.map((item) => {
    const wanted = idFrom(item.code || item.title)
    let key = wanted
    for (let count = 2; taken.has(key); count++) key = `${wanted}-${count}`
    if (key !== wanted) repeated.push(item.code || item.title)
    taken.add(key)
    return { key, ...item }
  })
  if (repeated.length)
    notes.push(`Bị trùng mã: ${[...new Set(repeated)].join(', ')}. Panel giữ cả hai.`)
  return { cases, notes }
}
