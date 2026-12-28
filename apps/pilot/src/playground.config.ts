import type { PlaygroundConfig } from '@team/playground'
import { pageOfUsers, type User } from '../shared/users.ts'
import { queryClient, USERS_LIST } from './api.ts'

const port = import.meta.env.VITE_BRIDGE_PORT
const person = (id: number, name: string): User => ({
  id,
  name,
  role: 'member',
  email: `mock${id}@test.example`,
  active: true,
})

export const config: PlaygroundConfig<User> = {
  apiPrefix: '/api/',
  endpoint: {
    alias: 'users.list',
    path: '/api/users',
    presets: { normal: [person(7, 'Minh Anh'), person(42, 'Lan Hương')], empty: [] },
    respond: (users, url) => pageOfUsers(users, url.searchParams),
  },
  // Reset rather than refetch, so cached pages of the old scenario are dropped too.
  refresh: () => queryClient.resetQueries({ queryKey: USERS_LIST }, { throwOnError: true }),
  bridgePort: port ? Number(port) : undefined,
}
