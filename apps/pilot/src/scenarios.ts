import type { User } from '../shared/users.ts'
// Made by the generator and kept as plain data. people.test.ts checks that they still match.
import japaneseUsers from './japanese-users.json'

// Synthetic people only.
const users: User[] = [
  {
    id: 7,
    name: 'Minh Anh',
    role: 'admin',
    email: 'mock7@test.example',
    active: true,
    avatar: null,
    joinedAt: '2025-03-07T00:00:00.000Z',
  },
  {
    id: 42,
    name: 'Lan Hương',
    role: 'member',
    email: 'mock42@test.example',
    active: true,
    avatar: null,
    joinedAt: '2025-06-12T00:00:00.000Z',
  },
]

// Every screen reads the same rows, so a deleted user disappears from all of them.
const reads = (delayMs = 0) =>
  ['users.list', 'users.detail', 'stats.total', 'stats.roles', 'activities.list'].map(
    (endpoint) => ({
      endpoint,
      responses: [{ status: 200, delayMs, fixture: 'users' }],
      afterLast: 'repeatLast',
    }),
  )

const deletes = (id: number, ...failures: object[]) => ({
  endpoint: 'users.delete',
  params: { id: String(id) },
  responses: [...failures, { status: 204, delayMs: 100, remove: { fixture: 'users', id } }],
  afterLast: 'block',
})

const rows = { fixture: 'users' }
const writes = [
  { endpoint: 'users.create', responses: [{ status: 201, add: rows }], afterLast: 'repeatLast' },
  {
    endpoint: 'users.update',
    responses: [{ status: 200, update: rows }],
    afterLast: 'repeatLast',
  },
  {
    endpoint: 'users.delete',
    responses: [{ status: 204, delayMs: 100, remove: rows }],
    afterLast: 'repeatLast',
  },
]

export const scenarios = [
  {
    version: 1,
    id: 'normal',
    name: 'Bình thường',
    fixtures: { users },
    rules: [...reads(), ...writes],
  },
  {
    version: 1,
    id: 'empty',
    name: 'Danh sách rỗng',
    hint: 'Mở trang Thành viên.',
    fixtures: { users: [] },
    rules: [...reads(), ...writes],
  },
  {
    version: 1,
    id: 'slow',
    name: 'Tải chậm 3 giây',
    hint: 'Mở trang Thành viên, xem lúc đang tải.',
    fixtures: { users },
    rules: reads(3000),
  },
  {
    version: 1,
    id: 'delete-forbidden',
    name: 'Không có quyền xóa',
    hint: 'Mở trang Thành viên, bấm Xóa ở một dòng bất kỳ.',
    fixtures: { users },
    rules: [
      ...reads(),
      {
        endpoint: 'users.delete',
        responses: [{ status: 403, body: { code: 'FORBIDDEN' } }],
        afterLast: 'repeatLast',
      },
    ],
  },
  {
    version: 1,
    id: 'delete-retry',
    name: 'Xóa Lan Hương lỗi một lần rồi thành công',
    hint: 'Mở trang Thành viên, bấm Xóa ở dòng Lan Hương.\nBấm Thử lại.',
    fixtures: { users },
    rules: [
      ...reads(),
      deletes(42, { status: 500, delayMs: 300, body: { code: 'DELETE_FAILED' } }),
    ],
  },
  {
    version: 1,
    id: 'japanese-long-names',
    name: 'Tên tiếng Nhật dài',
    hint: 'Mở trang Thành viên, rồi bấm vào một người có tên dài.',
    fixtures: { users: japaneseUsers },
    rules: [...reads(), deletes(42)],
  },
]
