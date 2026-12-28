import type { PlaygroundConfig } from '@team/playground'
import { loadUsers } from './users.ts'

const port = import.meta.env.VITE_BRIDGE_PORT

export const config: PlaygroundConfig = {
  apiPrefix: '/api/',
  endpoint: {
    alias: 'users.list',
    path: '/api/users',
    presets: {
      normal: [
        { id: 7, name: 'Minh Anh' },
        { id: 42, name: 'Lan Hương' },
      ],
      empty: [],
    },
  },
  refresh: async () => (await loadUsers()).length,
  bridgePort: port ? Number(port) : undefined,
}
