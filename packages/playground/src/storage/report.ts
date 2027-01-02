import type { Endpoints, Scenario } from '@ui-state-playground/contracts'
import { fullNameOf } from '../endpoints.ts'
import type { LogEntry } from '../engine/engine.ts'
import { describeStatus } from '../status.ts'
import { fileName } from './file.ts'

/** What the tester fills in or checks. */
export type Report = {
  build: string
  screen: string
  steps: string
  actual: string
  expected: string
}

export const REPORT_FIELDS = {
  build: 'Bản build',
  screen: 'Màn hình',
  steps: 'Các bước',
  actual: 'Kết quả thực tế',
  expected: 'Kết quả mong đợi',
} as const satisfies Record<keyof Report, string>

const MAX_LOG = 20

/** The tester continues from step 3, or checks it when the scenario says what to do. */
const firstSteps = (scenario: Scenario) =>
  [
    'Mở đúng bản build và màn hình ở trên.',
    `Trong panel Playground bấm "Nhập file", chọn ${fileName(scenario)} rồi chạy.`,
    // Test cases often number their steps.
    ...(scenario.hint ?? '').split(/\s*\n\s*/).map((line) => line.replace(/^\d+[.)]\s+/, '')),
  ]
    .map((step, at) => `${at + 1}. ${step}`)
    .join('\n')

export const newReport = (
  scenario: Scenario,
  build: string,
  screen: string,
  /** From the test case that failed. */
  { steps, expected = '' }: { steps?: string; expected?: string } = {},
): Report => ({
  build,
  screen,
  steps: firstSteps(steps ? { ...scenario, hint: steps } : scenario),
  actual: '',
  expected,
})

export const missingFields = (report: Report, scenario: Scenario) =>
  (Object.keys(REPORT_FIELDS) as (keyof Report)[]).filter((name) => {
    const text = report[name].trim()
    const untouched = name === 'steps' && text === firstSteps(scenario).trim()
    return !text || (untouched && !scenario.hint)
  })

/** Plain text, because a Backlog project uses either Markdown or its own notation. */
export function toReportText(
  report: Report,
  scenario: Scenario,
  log: readonly LogEntry[],
  endpoints: Endpoints,
) {
  const { build, screen, steps, actual, expected } = report
  const shown = log.slice(-MAX_LOG)
  const calls = shown.map(({ endpoint, turn, status, outcome }) => {
    const result =
      outcome === 'cancelled'
        ? 'đã hủy'
        : outcome === 'broken'
          ? `${describeStatus(status)}, lỗi trong config của Playground`
          : describeStatus(status)
    const name = endpoint ? fullNameOf(endpoints, endpoint) : 'API chưa khai báo'
    return `- ${name}${turn ? `, lượt ${turn}` : ''}: ${result}`
  })
  if (log.length > shown.length) calls.unshift(`(bỏ ${log.length - shown.length} lần gọi đầu)`)
  return `${REPORT_FIELDS.build}: ${build.trim()}
${REPORT_FIELDS.screen}: ${screen.trim()}
Kịch bản: ${scenario.name} (${scenario.id})
File đính kèm: ${fileName(scenario)}

${REPORT_FIELDS.steps}:
${steps.trim()}

${REPORT_FIELDS.actual}:
${actual.trim()}

${REPORT_FIELDS.expected}:
${expected.trim()}

API giả đã trả về:
${calls.join('\n') || '- chưa có lần gọi nào'}
`
}
