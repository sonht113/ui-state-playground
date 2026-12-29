import type { ApiEndpoint, PlaygroundConfig } from '@ui-state-playground/core'
import { newUser, pageOfUsers, type User, type UserInput } from '../shared/users.ts'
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
        label: 'Danh sách thành viên',
        respond: (rows, { url }) => pageOfUsers(users(rows), url.searchParams),
      },
      'users.detail': {
        method: 'GET',
        path: '/api/users/:id',
        label: 'Chi tiết thành viên',
        respond: (rows, { params }) => users(rows).find(({ id }) => String(id) === params.id),
      },
      'users.create': {
        method: 'POST',
        path: '/api/users',
        label: 'Thêm thành viên',
        toRow: (input) => newUser(input as UserInput),
      },
      'users.update': { method: 'PATCH', path: '/api/users/:id', label: 'Sửa thành viên' },
      'users.delete': { method: 'DELETE', path: '/api/users/:id', label: 'Xóa thành viên' },
      'stats.total': {
        method: 'GET',
        path: '/api/stats/total',
        label: 'Số thành viên',
        respond: (rows) => ({
          total: rows.length,
          active: users(rows).filter(({ active }) => active).length,
        }),
      },
      'stats.roles': {
        method: 'GET',
        path: '/api/stats/roles',
        label: 'Số người theo vai trò',
        respond: (rows) =>
          (['owner', 'admin', 'member'] as const).map((role) => ({
            role,
            count: users(rows).filter((user) => user.role === role).length,
          })),
      },
      'activities.list': {
        method: 'GET',
        path: '/api/activities',
        label: 'Hoạt động gần đây',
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
