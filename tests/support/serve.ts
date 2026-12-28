import { readFile } from 'node:fs/promises'
import { createServer, type IncomingMessage } from 'node:http'
import { extname, join, normalize } from 'node:path'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
}

type ApiResponse = { status: number; body?: unknown }

/**
 * Serves a build and stands in for the real API. Every request that reaches /api/
 * is counted here, outside the browser, so the count does not depend on the mock.
 */
export function serve(options: {
  dist: string
  port: number
  api: (req: IncomingMessage, url: URL) => ApiResponse
  reset: () => void
}) {
  let apiRequests = 0

  createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const json = ({ status, body }: ApiResponse) =>
      res
        .writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
        .end(body === undefined ? undefined : JSON.stringify(body))

    if (url.pathname.startsWith('/api/')) {
      apiRequests++
      return json(options.api(req, url))
    }
    if (req.method === 'GET' && url.pathname === '/__test/counter') {
      return json({ status: 200, body: { apiRequests } })
    }
    if (req.method === 'POST' && url.pathname === '/__test/reset') {
      options.reset()
      apiRequests = 0
      return json({ status: 200, body: { apiRequests } })
    }
    // Paths without an extension are client-side routes.
    const file = extname(url.pathname) ? normalize(url.pathname) : 'index.html'
    try {
      const content = await readFile(join(options.dist, file))
      res
        .writeHead(200, {
          'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
          'cache-control': 'no-store',
        })
        .end(content)
    } catch {
      res.writeHead(404).end()
    }
  }).listen(options.port, '127.0.0.1', () => console.log(`http://localhost:${options.port}`))
}
