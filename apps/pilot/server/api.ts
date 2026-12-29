import type { FakeApi } from '../../../tests/support/serve.ts'
import { newUser, pageOfUsers, type Role, type User, type UserInput } from '../shared/users.ts'

const LAST = ['An', 'Bình', 'Chi', 'Dũng', 'Giang', 'Hà']
const roleOf = (id: number): Role => (id === 1 ? 'owner' : id % 6 === 0 ? 'admin' : 'member')

// Synthetic people only.
const seed = (): User[] =>
  Array.from({ length: 36 }, (_, index) => {
    const id = index + 1
    return {
      id,
      name: `${LAST[index % LAST.length]} Thử ${String(id).padStart(2, '0')}`,
      role: roleOf(id),
      email: `user${id}@test.example`,
      active: id % 5 !== 0,
      avatar: null,
      joinedAt: new Date(Date.UTC(2025, 0, id)).toISOString(),
    }
  })

export function createApi(): FakeApi {
  let users = seed()
  return {
    reset: () => {
      users = seed()
    },
    api: (req, url, body) => {
      const notFound = { status: 404, body: { code: 'NOT_FOUND' } }
      const id = /^\/api\/users\/(\d+)$/.exec(url.pathname)?.[1]
      const user = users.find((item) => String(item.id) === id)

      if (req.method === 'DELETE') {
        if (!user) return notFound
        if (user.role === 'owner') return { status: 403, body: { code: 'FORBIDDEN' } }
        users = users.filter((item) => item !== user)
        return { status: 204 }
      }
      if (req.method === 'POST' && url.pathname === '/api/users') {
        const created = {
          ...newUser(body as UserInput),
          id: Math.max(...users.map((u) => u.id)) + 1,
        }
        users = [...users, created]
        return { status: 201, body: created }
      }
      if (req.method === 'PATCH') {
        if (!user) return notFound
        const changed = { ...user, ...(body as Partial<UserInput>) }
        users = users.map((item) => (item === user ? changed : item))
        return { status: 200, body: changed }
      }
      if (req.method !== 'GET') return notFound
      if (id) return user ? { status: 200, body: user } : notFound
      switch (url.pathname) {
        case '/api/users':
          return { status: 200, body: pageOfUsers(users, url.searchParams) }
        case '/api/stats/total':
          return {
            status: 200,
            body: { total: users.length, active: users.filter((item) => item.active).length },
          }
        case '/api/stats/roles':
          return {
            status: 200,
            body: (['owner', 'admin', 'member'] as const).map((role) => ({
              role,
              count: users.filter((item) => item.role === role).length,
            })),
          }
        case '/api/activities':
          return {
            status: 200,
            body: users
              .slice(-3)
              .map((item) => ({ id: item.id, text: `${item.name} đã tham gia` })),
          }
        default:
          return notFound
      }
    },
  }
}
