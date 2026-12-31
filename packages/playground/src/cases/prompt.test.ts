import { expect, test } from 'vitest'
import { createSession } from '../session.ts'
import { readOutcomes } from './outcome.ts'
import { parseCases } from './parse.ts'
import { promptFor } from './prompt.ts'

const session = createSession(
  {
    api: {
      prefix: '/api/',
      endpoints: {
        'users.list': { method: 'GET', path: '/api/users', label: 'Danh sách người dùng' },
        'users.update': { method: 'PATCH', path: '/api/users/:id' },
      },
    },
    scenarios: [
      {
        version: 1,
        id: 'normal',
        name: 'Bình thường',
        fixtures: { users: [{ id: 'u-1', email: 'secret@example.com', team: { name: 'Đội 1' } }] },
        rules: [
          {
            endpoint: 'users.list',
            responses: [{ status: 200, fixture: 'users' }],
            afterLast: 'repeatLast',
          },
        ],
      },
    ],
    refresh: async () => undefined,
  },
  'http://app.test',
)
const prompt = promptFor('TC-9\tĐổi tên', session, {
  '/users': ['users.list', 'GET /api/other'],
  '/': [],
})

test('tells which APIs and pages there are, without any data', () => {
  expect(prompt).toContain(
    '- GET /users (Danh sách người dùng): danh sách, mỗi dòng: { id, email, team { name } }',
  )
  expect(prompt).toContain('- PATCH /users/:id\n')
  expect(prompt).toContain('- /users: gọi GET /users\n- /\n')
  expect(prompt).toContain('TC-9\tĐổi tên')
  expect(prompt).not.toContain('secret')
})

test('asks for what the panel can read', () => {
  const [, block = ''] = /````md\n([\s\S]*?)\n````/.exec(prompt) ?? []
  const { cases, notes } = parseCases(block)
  expect(notes).toEqual([])
  expect(cases.map(({ code }) => code)).toEqual(['TC-001', 'TC-002', 'TC-003', 'TC-004'])
  expect(cases.at(-1)?.real).toBe('phải gửi email thật')
  const written = cases.flatMap(({ apis = [] }) => apis)
  expect(written).toHaveLength(3)
  expect(written.every(({ text }) => readOutcomes(text))).toBe(true)
  expect(written[2]?.data).toHaveLength(2)
})

test('can ask for the ones that are missing', () => {
  const rest = promptFor('TC-8\tA\nTC-9\tB', session, {}, [{ code: 'TC-9', title: 'B' }])
  expect(rest).toContain('Chỉ chuyển 1 test case sau')
  expect(rest).toContain('\n  - TC-9: B\n')
  expect(rest).not.toContain('Giữ đủ test case')
  expect(prompt).toContain('Giữ đủ test case')
})
