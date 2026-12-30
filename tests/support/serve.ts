import { readFile } from 'node:fs/promises'
import { createServer, type IncomingMessage } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize } from 'node:path'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
}

type ApiResponse = { status: number; body?: unknown }
type ApiHandler = (req: IncomingMessage, url: URL, body: unknown) => ApiResponse

export type FakeApi = {
  /** `body` is the JSON that was sent, if any. */
  api: ApiHandler
  extra?: { prefix: string; api: ApiHandler }
  reset: () => void
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  let text = ''
  for await (const chunk of req) text += chunk
  return text ? JSON.parse(text) : undefined
}

/**
 * Serves a build and stands in for the real API. Every request that reaches /api/
 * is counted here, outside the browser, so the count does not depend on the mock.
 * Port 0 picks a free one.
 */
export async function serve(options: FakeApi & { dist: string; port: number; host?: string }) {
  let apiRequests = 0

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const json = ({ status, body }: ApiResponse) =>
      res
        .writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
        .end(body === undefined ? undefined : JSON.stringify(body))

    if (url.pathname.startsWith('/api/')) {
      apiRequests++
      return json(options.api(req, url, await readJson(req)))
    }
    if (options.extra && url.pathname.startsWith(options.extra.prefix)) {
      return json(options.extra.api(req, url, await readJson(req)))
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
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(options.port, options.host ?? '127.0.0.1', resolve)
  })
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}`,
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  }
}
