import { parseScenario, SCENARIO_LIMITS, type Scenario } from '@ui-state-playground/contracts'
import { expect, test } from 'vitest'
import sample from '../../../../docs/delete-retry.v1.json'
import { createEngine } from '../engine/engine.ts'
import { describeChanges } from '../react/describe.ts'
import { fileName, readScenarioFile, toFileText } from './file.ts'
import { missingFields, newReport, toReportText } from './report.ts'

const endpoints = {
  'users.list': { method: 'GET', path: '/api/users' },
  'users.delete': { method: 'DELETE', path: '/api/users/:id' },
} as const
const parsed = parseScenario(sample, endpoints)
if (!parsed.ok) throw new Error('bad sample')
const { scenario } = parsed
const file = (text: BlobPart) => new File([text], 'a.json')

test('a file holds the data from before any request and reads back the same', async () => {
  const engine = createEngine({ origin: 'https://app.test', endpoints }, scenario)
  const remove = { method: 'DELETE', url: 'https://app.test/api/users/42' }
  await engine.handle(remove)
  await engine.handle(remove)
  expect(engine.countRows()).toEqual({ users: 1 })
  expect(await readScenarioFile(file(toFileText(scenario)), endpoints)).toEqual(parsed)
  expect(fileName(scenario)).toBe('users-delete-retry.v1.json')
})

test('leaves out the spaces when only that keeps the file within the limit', async () => {
  const rows = Array.from({ length: 1000 }, (_, id) => ({ id, list: Array(300).fill(1) }))
  const large: Scenario = {
    ...scenario,
    fixtures: { users: rows },
    rules: scenario.rules.slice(0, 1),
  }
  const text = toFileText(large)
  expect(JSON.stringify(large, null, 2).length).toBeGreaterThan(SCENARIO_LIMITS.fileBytes)
  expect(await readScenarioFile(file(text), endpoints)).toMatchObject({ ok: true })
})

test.each([
  ['File lớn hơn 1 MiB.', 'x'.repeat(SCENARIO_LIMITS.fileBytes + 1)],
  ['không phải JSON', '{'],
])('refuses a file: %s', async (message, text) => {
  const result = await readScenarioFile(file(text), endpoints)
  expect(result.ok || result.errors[0]?.message).toContain(message)
})

test('lists only what a file changes', () => {
  const [list, remove] = scenario.rules
  if (!list || !remove) throw new Error('bad sample')
  expect(describeChanges(scenario, scenario)).toEqual([])
  const next: Scenario = {
    ...scenario,
    fixtures: { users: scenario.fixtures.users?.map((row) => ({ ...row, name: 'x' })) ?? [] },
    rules: [
      { ...list, responses: [{ status: 503, delayMs: 20 }] },
      { ...list, endpoint: 'users.other' },
    ],
  }
  expect(describeChanges(scenario, next)).toEqual([
    { target: 'Dữ liệu users', before: '2 dòng', after: '2 dòng (nội dung khác)' },
    { target: 'users.list', before: '200', after: '503 sau 20 ms' },
    { target: 'users.delete id=42', before: expect.any(String), after: undefined },
    { target: 'users.other', before: undefined, after: '200' },
  ])
})

test('a report is only complete with everything the tester has to say', () => {
  const report = newReport(scenario, 'abc123', 'https://app.test/users')
  expect(missingFields(report, scenario)).toEqual(['steps', 'actual', 'expected'])
  const steps = `${report.steps}Bấm Xóa`
  const full = { ...report, steps, actual: 'Mất dòng', expected: 'Còn dòng' }
  expect(missingFields(full, scenario)).toEqual([])
  expect(missingFields({ ...full, build: ' ' }, scenario)).toEqual(['build'])

  const entry = { at: 0, endpoint: 'users.delete', outcome: 'answered' } as const
  const log = Array.from({ length: 22 }, (_, id) => ({ ...entry, id, turn: id + 1, status: 500 }))
  const text = toReportText(full, scenario, [
    ...log,
    { ...entry, id: 99, turn: null, endpoint: null, status: 501, outcome: 'blocked' },
  ])
  expect(text).toContain('Bản build: abc123')
  expect(text).toContain('File đính kèm: users-delete-retry.v1.json')
  expect(text).toContain('(bỏ 3 lần gọi đầu)\n- users.delete, lượt 4: 500')
  expect(text).toContain('- API chưa khai báo: 501')
  // Names in the data stay in the file.
  expect(text).not.toContain('Lan Hương')
})
