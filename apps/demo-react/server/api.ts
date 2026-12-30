import type { FakeApi } from '../../../tests/support/serve.ts'

const seed = () => [
  { id: 1, name: 'Server test 1' },
  { id: 2, name: 'Server test 2' },
]

export function createApi(): FakeApi {
  let users = seed()
  const tickets = new Map<string, unknown>()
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
    extra: {
      prefix: '/__test/backlog/',
      api(req, url, body) {
        if (req.method === 'POST' && url.pathname === '/__test/backlog/tickets') {
          const project = (body as { project?: string } | undefined)?.project
          if (project !== 'DEMO' && project !== 'QA') {
            return { status: 400, body: { error: 'Chọn project DEMO hoặc QA.', retryable: true } }
          }
          const issueKey = `${project}-${tickets.size + 1}`
          tickets.set(issueKey, body)
          const issueUrl = new URL(`/__test/backlog/${issueKey}`, `http://${req.headers.host}`)
          return { status: 201, body: { issueKey, url: issueUrl.href } }
        }
        const ticket = tickets.get(url.pathname.split('/').at(-1) ?? '')
        return req.method === 'GET' && ticket ? { status: 200, body: ticket } : { status: 404 }
      },
    },
  }
}
