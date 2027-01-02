import {
  NETWORK_ERROR,
  type Endpoints,
  type Scenario,
  type Status,
} from '@ui-state-playground/contracts'
import { labelOf } from '../endpoints.ts'
import type { ApiEndpoint } from '../engine/engine.ts'
import { describeQuery, toQueryText, type Query } from '../limits.ts'
import { describeStatus, isFailure } from '../status.ts'
import type { NameProps } from './Name.tsx'

/** From here on a tester notices the wait. */
const SLOW_MS = 1000

/** An API and the requests it is limited to. */
export const describeApi = (
  endpoints: Endpoints,
  alias: string,
  { params = {}, query }: { params?: Record<string, string>; query?: Query } = {},
): NameProps => ({
  label: endpoints[alias]?.label,
  code: [
    alias,
    ...Object.entries(params)
      .filter(([, value]) => value)
      .map((pair) => pair.join('=')),
    ...(toQueryText(query) ? [`?${toQueryText(query)}`] : []),
  ].join(' '),
})

type Turn = { status: number | string; delayMs: number | string; untilAction?: boolean }

export const describeTurns = (turns: readonly Turn[]) =>
  turns
    .map(({ status, delayMs, untilAction }, at) =>
      [
        describeStatus(status),
        Number(delayMs) && `sau ${delayMs} ms`,
        // After the last one there is nothing to wait for.
        untilAction && at < turns.length - 1 && 'tới khi thử lại',
      ]
        .filter(Boolean)
        .join(' '),
    )
    .join(' → ')

type Part = { name: NameProps; text: string; content: string }
type Line = { name: NameProps; before?: string; after?: string }

function describeParts({ fixtures, rules }: Scenario, endpoints: Endpoints) {
  const lists = Object.entries(fixtures).map(([code, rows]) => ({
    name: { label: 'Dữ liệu', code },
    text: `${rows.length} dòng`,
    content: JSON.stringify(rows),
  }))
  const apis = rules.map((rule) => {
    const end = rule.afterLast === 'block' ? ', hết lượt thì chặn' : ''
    return {
      name: describeApi(endpoints, rule.endpoint, rule),
      text: `${describeTurns(rule.responses)}${end}`,
      content: JSON.stringify(rule),
    }
  })
  return new Map<string, Part>(
    [...lists, ...apis].map((part) => [`${part.name.label} ${part.name.code}`, part]),
  )
}

/** What changes when `after` runs instead of `before`. Parts that stay the same are left out. */
export function describeChanges(before: Scenario, after: Scenario, endpoints: Endpoints): Line[] {
  const [old, next] = [describeParts(before, endpoints), describeParts(after, endpoints)]
  return [...new Map([...old, ...next])].flatMap(([key, { name }]) => {
    const [a, b] = [old.get(key), next.get(key)]
    if (a?.content === b?.content) return []
    const detail = a?.text === b?.text ? ' (nội dung khác)' : ''
    return [{ name, before: a?.text, after: b && `${b.text}${detail}` }]
  })
}

/**
 * What to do in the app to see a scenario. When its author did not say, this is worked out from the
 * APIs that fail or are slow. Undefined when opening any screen shows it.
 */
export function describeHint(
  { hint, rules }: Scenario,
  endpoints: Record<string, ApiEndpoint>,
): string | undefined {
  if (hint) return hint
  const special = rules.filter(({ responses }) =>
    responses.some(({ status, delayMs }) => isFailure(status) || delayMs >= SLOW_MS),
  )
  const reads = (alias: string) => endpoints[alias]?.method === 'GET'
  const aliases = [...new Set(special.map(({ endpoint }) => endpoint))]
  const everywhere =
    aliases.some(reads) &&
    rules.every((rule) => special.includes(rule) || endpoints[rule.endpoint]?.essential)
  // With more of them the tester meets one soon enough, and the line would be too long.
  if (everywhere || aliases.length > 3) return undefined

  const nameOf = (alias: string) => {
    const [rule, ...others] = special.filter(({ endpoint }) => endpoint === alias)
    const limits = Object.entries(rule?.params ?? {}).map((pair) => pair.join(' '))
    if (rule?.query) limits.push(describeQuery(rule.query))
    const only = !others.length && limits.length ? ` (${limits.join(', ')})` : ''
    return `“${labelOf(endpoints, alias)}”${only}`
  }
  const say = (start: string, some: string[]) =>
    some.length ? [`${start} ${some.map(nameOf).join(', ')}.`] : []
  const writes = aliases.filter((alias) => !reads(alias))
  const lines = [...say('Mở màn hình có', aliases.filter(reads)), ...say('Dùng chức năng', writes)]
  return lines.join(' ') || undefined
}

type Tag = { text: string; tone: '' | 'good' | 'bad' | 'slow' }

const FAILURES: Partial<Record<Status, string>> = {
  401: 'chưa đăng nhập',
  403: 'không có quyền',
  404: 'không tìm thấy',
  [NETWORK_ERROR]: describeStatus(NETWORK_ERROR),
}
const describeOutcome = (status: Status) =>
  isFailure(status) ? (FAILURES[status] ?? `lỗi ${status}`) : 'được'

/** For people who do not read status codes, for example `2 lần lỗi 500 rồi được`. */
function describeOutcomes(statuses: readonly Status[]) {
  const steps: { text: string; times: number }[] = []
  for (const status of statuses) {
    const text = describeOutcome(status)
    const last = steps.at(-1)
    if (last?.text === text) last.times++
    else steps.push({ text, times: 1 })
  }
  return steps
    .map(({ text, times }, at) =>
      times > 1 && at < steps.length - 1 ? `${times} lần ${text}` : text,
    )
    .join(' rồi ')
}

/** A few words that tell scenarios apart in the list. */
export function describeTags({ fixtures, rules }: Scenario): Tag[] {
  const turns = rules.flatMap(({ responses }) => responses)
  const failing = rules
    .filter(({ responses }) => responses.some(({ status }) => isFailure(status)))
    .map(({ responses }) => describeOutcomes(responses.map(({ status }) => status)))
  const delay = Math.max(...turns.map(({ delayMs }) => delayMs))
  const rows = Object.values(fixtures).reduce((sum, items) => sum + items.length, 0)
  const tags: Tag[] = [...new Set(failing)].slice(0, 2).map((text) => ({ text, tone: 'bad' }))
  if (delay >= SLOW_MS) {
    tags.push({ text: `chờ ${(delay / 1000).toLocaleString('vi')} giây`, tone: 'slow' })
  }
  if (!tags.length && Object.keys(fixtures).length) {
    tags.push(rows ? { text: `${rows} dòng`, tone: 'good' } : { text: 'rỗng', tone: '' })
  }
  return tags
}
