import type { PlaygroundConfig } from '@ui-state-playground/core'
// The sample from the plan, unchanged.
import deleteRetry from '../../../docs/delete-retry.v1.json'
import { loadUsers } from './users.ts'

const port = import.meta.env.VITE_BRIDGE_PORT
const { fixtures } = deleteRetry

const list = (delayMs = 0) => ({
  endpoint: 'users.list',
  responses: [{ status: 200, delayMs, fixture: 'users' }],
  afterLast: 'repeatLast',
})
const deletes = (id: number) => ({
  endpoint: 'users.delete',
  params: { id: String(id) },
  responses: [{ status: 204, remove: { fixture: 'users', id } }],
  afterLast: 'block',
})
const forbidden = {
  endpoint: 'users.delete',
  responses: [{ status: 403, body: { code: 'FORBIDDEN' } }],
  afterLast: 'repeatLast',
}
const preset = (id: string, name: string, rules: object[], data: object = fixtures) => ({
  version: 1,
  id,
  name,
  fixtures: data,
  rules,
})

export const config: PlaygroundConfig = {
  api: {
    prefix: '/api/',
    endpoints: {
      'users.list': { method: 'GET', path: '/api/users' },
      'users.delete': { method: 'DELETE', path: '/api/users/:id' },
    },
  },
  scenarios: [
    preset('normal', 'Bình thường', [list(), deletes(7), deletes(42)]),
    preset('empty', 'Danh sách rỗng', [list()], { users: [] }),
    preset('slow', 'Tải chậm 3 giây', [list(3000)]),
    preset('delete-forbidden', 'Không có quyền xóa', [list(), forbidden]),
    deleteRetry,
  ],
  refresh: loadUsers,
  bridgePort: port ? Number(port) : undefined,
  backlog: { endpoint: '/__test/backlog/tickets', projects: ['DEMO', 'QA'] },
}
