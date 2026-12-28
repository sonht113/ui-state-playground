import type { PlaygroundConfig } from '@team/playground'
// The sample from the plan, unchanged.
import deleteRetry from '../../../docs/delete-retry.v1.json'
import { loadUsers } from './users.ts'

const port = import.meta.env.VITE_BRIDGE_PORT
const list = {
  endpoint: 'users.list',
  responses: [{ status: 200, fixture: 'users' }],
  afterLast: 'repeatLast',
}

export const config: PlaygroundConfig = {
  api: {
    prefix: '/api/',
    endpoints: {
      'users.list': { method: 'GET', path: '/api/users' },
      'users.delete': { method: 'DELETE', path: '/api/users/:id' },
    },
  },
  scenarios: [
    {
      version: 1,
      id: 'normal',
      name: 'Bình thường',
      fixtures: deleteRetry.fixtures,
      rules: [list],
    },
    { version: 1, id: 'empty', name: 'Danh sách rỗng', fixtures: { users: [] }, rules: [list] },
    deleteRetry,
  ],
  refresh: loadUsers,
  bridgePort: port ? Number(port) : undefined,
}
