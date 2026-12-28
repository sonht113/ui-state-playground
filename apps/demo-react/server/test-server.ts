import { join } from 'node:path'
import { serve } from '../../../tests/support/serve.ts'

const seed = () => [
  { id: 1, name: 'Server test 1' },
  { id: 2, name: 'Server test 2' },
]
let users = seed()

serve({
  dist: join(import.meta.dirname, '..', process.env.DIST ?? 'dist'),
  port: Number(process.env.PORT ?? 5173),
  reset: () => {
    users = seed()
  },
  api: (req, url) => {
    if (req.method === 'GET' && url.pathname === '/api/users') return { status: 200, body: users }
    const id = /^\/api\/users\/(\d+)$/.exec(url.pathname)?.[1]
    if (req.method === 'DELETE' && users.some((user) => String(user.id) === id)) {
      users = users.filter((user) => String(user.id) !== id)
      return { status: 204 }
    }
    return { status: 404, body: { code: 'NOT_FOUND' } }
  },
})
