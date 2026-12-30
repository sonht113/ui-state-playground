import { parseScenario, SCENARIO_LIMITS, type Scenario } from '@ui-state-playground/contracts'
import { expect, test } from 'vitest'
import sample from '../../../../docs/delete-retry.v1.json'
import { createEngine } from '../engine/engine.ts'
import { describeChanges } from '../react/describe.ts'
import { fileName, readScenarioFile, toFileText } from './file.ts'
import { missingFields, newReport, toReportText } from './report.ts'

const endpoints = {
  'users.list': { method: 'GET', path: '/api/users' },
  'users.delete': { method: 'DELETE', path: '/api/users/:id', label: 'Xóa thành viên' },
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
  expect(describeChanges(scenario, scenario, endpoints)).toEqual([])
  const next: Scenario = {
    ...scenario,
    fixtures: { users: scenario.fixtures.users?.map((row) => ({ ...row, name: 'x' })) ?? [] },
    rules: [
      { ...list, responses: [{ status: 503, delayMs: 20 }] },
      { ...list, endpoint: 'users.other' },
    ],
  }
  expect(describeChanges(scenario, next, endpoints)).toEqual([
    {
      name: { label: 'Dữ liệu', code: 'users' },
      before: '2 dòng',
      after: '2 dòng (nội dung khác)',
    },
    { name: { code: 'users.list' }, before: '200', after: '503 sau 20 ms' },
    {
      name: { label: 'Xóa thành viên', code: 'users.delete id=42' },
      before: expect.any(String),
      after: undefined,
    },
    { name: { code: 'users.other' }, before: undefined, after: '200' },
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
  const other = { ...entry, id: 99, turn: null, status: 501, outcome: 'blocked' } as const
  const lost = { ...entry, id: 98, turn: 23, status: 'networkError' } as const
  const calls = [...log, lost, { ...other, endpoint: 'users.list' }, { ...other, endpoint: null }]
  const text = toReportText(full, scenario, calls, endpoints)
  expect(text).toContain('Bản build: abc123')
  expect(text).toContain('File đính kèm: users-delete-retry.v1.json')
  expect(text).toContain('(bỏ 5 lần gọi đầu)\n- Xóa thành viên (users.delete), lượt 6: 500')
  expect(text).toContain('lượt 23: mất mạng')
  expect(text).toContain('- users.list: 501\n- API chưa khai báo: 501')
  // Names in the data stay in the file.
  expect(text).not.toContain('Lan Hương')
})

test('a report starts with the steps the scenario already knows', () => {
  const hinted = { ...scenario, hint: 'Bấm Xóa ở dòng Lan Hương.\nBấm Thử lại.' }
  const report = newReport(hinted, 'abc123', 'https://app.test/users')
  expect(report.steps).toContain('\n3. Bấm Xóa ở dòng Lan Hương.\n4. Bấm Thử lại.')
  expect(missingFields(report, hinted)).toEqual(['actual', 'expected'])
  expect(missingFields({ ...report, steps: '' }, hinted)).toContain('steps')
})
