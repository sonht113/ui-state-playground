import type { FakeApi } from '../../../tests/support/serve.ts'

const seed = () => [
  { id: 1, name: 'Server test 1' },
  { id: 2, name: 'Server test 2' },
]

export function createApi(): FakeApi {
  let users = seed()
  return {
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
  }
}
