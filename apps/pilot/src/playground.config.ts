import type { ApiEndpoint, PlaygroundConfig } from '@ui-state-playground/core'
import { pageOfUsers, type User } from '../shared/users.ts'
import { queryClient } from './api.ts'
import { toUser } from './people.ts'
import { scenarios } from './scenarios.ts'

const port = import.meta.env.VITE_BRIDGE_PORT

type Rows = Parameters<NonNullable<ApiEndpoint['respond']>>[0]
// Fixtures in scenarios.ts hold complete users.
const users = (rows: Rows) => rows as unknown as User[]

export const config: PlaygroundConfig = {
  api: {
    prefix: '/api/',
    endpoints: {
      'users.list': {
        method: 'GET',
        path: '/api/users',
        respond: (rows, { url }) => pageOfUsers(users(rows), url.searchParams),
      },
      'users.detail': {
        method: 'GET',
        path: '/api/users/:id',
        respond: (rows, { params }) => users(rows).find(({ id }) => String(id) === params.id),
      },
      'users.delete': { method: 'DELETE', path: '/api/users/:id' },
      'stats.total': {
        method: 'GET',
        path: '/api/stats/total',
        respond: (rows) => ({
          total: rows.length,
          active: users(rows).filter(({ active }) => active).length,
        }),
      },
      'stats.roles': {
        method: 'GET',
        path: '/api/stats/roles',
        respond: (rows) =>
          (['owner', 'admin', 'member'] as const).map((role) => ({
            role,
            count: users(rows).filter((user) => user.role === role).length,
          })),
      },
      'activities.list': {
        method: 'GET',
        path: '/api/activities',
        respond: (rows) => users(rows).map(({ id, name }) => ({ id, text: `${name} đã tham gia` })),
      },
    },
  },
  scenarios,
  // Reset rather than refetch, so cached pages of the old scenario are dropped too.
  refresh: () => queryClient.resetQueries(undefined, { throwOnError: true }),
  people: { fixture: 'users', toRow: toUser },
  build: import.meta.env.VITE_BUILD,
  bridgePort: port ? Number(port) : undefined,
}
