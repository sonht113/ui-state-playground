import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'

// Serves the build and stands in for the real API. Every request that reaches /api/ is counted.
const PORT = Number(process.env.PORT ?? 5173)
const DIST = join(import.meta.dirname, '../dist')
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
}
let apiRequests = 0

createServer(async (req, res) => {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost')
  const json = (status: number, body: unknown) =>
    res
      .writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      .end(JSON.stringify(body))

  if (pathname.startsWith('/api/')) {
    apiRequests++
    if (req.method === 'GET' && pathname === '/api/users') {
      return json(200, [{ id: 1, name: 'Dữ liệu từ server test' }])
    }
    return json(404, { code: 'NOT_FOUND' })
  }
  if (pathname === '/__test/counter') {
    if (req.method === 'DELETE') apiRequests = 0
    return json(200, { apiRequests })
  }
  const file = pathname === '/' ? 'index.html' : normalize(pathname)
  try {
    const content = await readFile(join(DIST, file))
    res
      .writeHead(200, {
        'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
        'cache-control': 'no-store',
      })
      .end(content)
  } catch {
    res.writeHead(404).end()
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Demo: http://localhost:${PORT}`))
