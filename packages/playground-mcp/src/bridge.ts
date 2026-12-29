import { randomInt, randomUUID } from 'node:crypto'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { TabMessage, type ServerMessage } from '@ui-state-playground/contracts'
import { WebSocketServer, type WebSocket } from 'ws'

const CODE_TTL_MS = 120_000
const MAX_ATTEMPTS = 5
const PAIR_TIMEOUT_MS = 10_000
const REPLY_TIMEOUT_MS = 5_000
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export class BridgeError extends Error {
  code: 'disconnected' | 'port_busy' | 'timeout'
  constructor(code: BridgeError['code']) {
    super(code)
    this.code = code
  }
}

type Reply = Exclude<TabMessage, { type: 'pair' }>
type Waiting = {
  type: Reply['type']
  resolve: (reply: Reply) => void
  reject: (error: BridgeError) => void
}
type Query = { type: 'get_registry' } | { type: 'get_state' } | { type: 'propose'; preset: string }

const REPLY_TYPE = { get_registry: 'registry', get_state: 'state', propose: 'proposed' } as const

export function parseOrigins(value: string): Set<string> {
  const origins = value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  for (const origin of origins) {
    if (origin.includes('*') || !URL.canParse(origin) || new URL(origin).origin !== origin) {
      throw new Error(`PLAYGROUND_ORIGINS không hợp lệ: ${origin}`)
    }
  }
  if (!origins.length) throw new Error('PLAYGROUND_ORIGINS đang trống')
  return new Set(origins)
}

export class Bridge {
  #origins: Set<string>
  #port: number
  #host: string
  #tab: WebSocket | null = null
  #code: { value: string; expires: number; attempts: number } | null = null
  #waiting = new Map<string, Waiting>()
  #http = createServer((req, res) => this.#serve(req, res))
  #listening: Promise<void> | null = null

  constructor(origins: Set<string>, port: number) {
    this.#origins = origins
    this.#port = port
    this.#host = `127.0.0.1:${port}`
    const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 })
    this.#http.on('upgrade', (req, socket, head) => {
      const { host, origin } = req.headers
      if (host !== this.#host || req.url !== '/' || !origin) {
        socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
        return
      }
      wss.handleUpgrade(req, socket, head, (ws) =>
        this.#origins.has(origin) ? this.#accept(ws) : refuse(ws, 'unknown_origin'),
      )
    })
  }

  // Retried on every tool call, so a port released by another client is picked up.
  listen(): Promise<void> {
    this.#listening ??= new Promise<void>((resolve, reject) => {
      const onError = () => {
        this.#listening = null
        reject(new BridgeError('port_busy'))
      }
      this.#http.once('error', onError)
      this.#http.listen(this.#port, '127.0.0.1', () => {
        this.#http.off('error', onError)
        resolve()
      })
    })
    return this.#listening
  }

  async ask(query: Query): Promise<Reply> {
    await this.listen()
    const tab = this.#tab
    if (!tab) throw new BridgeError('disconnected')
    const requestId = randomUUID()
    return new Promise<Reply>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#waiting.delete(requestId)
        reject(new BridgeError('timeout'))
      }, REPLY_TIMEOUT_MS)
      this.#waiting.set(requestId, {
        type: REPLY_TYPE[query.type],
        resolve: (reply) => {
          clearTimeout(timer)
          resolve(reply)
        },
        reject: (error) => {
          clearTimeout(timer)
          reject(error)
        },
      })
      send(tab, { ...query, requestId })
    })
  }

  // The code is shown to the person here only. It never goes into tool results or logs.
  #serve(req: IncomingMessage, res: ServerResponse) {
    if (req.headers.host !== this.#host || req.method !== 'GET' || req.url !== '/pair') {
      res.writeHead(404).end()
      return
    }
    // Other sites cannot read this page, so the list stays with the person at this machine.
    const origins = [...this.#origins].map(
      (origin) => `<li><code>${escapeHtml(origin)}</code></li>`,
    )
    const body = this.#tab
      ? '<p>Đã ghép với một tab. Ngắt tab đó trước khi ghép tab khác.</p>'
      : `<p>Nhập mã này vào tab cần điều khiển:</p><p id="code" style="font:700 48px monospace">${this.#currentCode()}</p><p>Mã dùng một lần, hết hạn sau 2 phút. Không gửi mã vào hội thoại AI.</p>`
    res.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'content-security-policy':
        "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
      'referrer-policy': 'no-referrer',
      refresh: '5',
    })
    res.end(
      `<!doctype html><html lang="vi"><title>Mã ghép Playground</title><body style="font-family:system-ui;margin:48px"><h1>Ghép tab với Claude</h1>${body}<h2 style="margin-top:40px;font-size:18px">Địa chỉ được ghép</h2><ul id="origins">${origins.join('')}</ul><p>App ở địa chỉ khác thì thêm vào <code>PLAYGROUND_ORIGINS</code>, cách nhau bằng dấu phẩy, rồi mở lại Claude.</p></body></html>`,
    )
  }

  #currentCode(): string {
    if (!this.#code || this.#code.expires <= Date.now()) {
      const value = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')
      this.#code = { value, expires: Date.now() + CODE_TTL_MS, attempts: 0 }
    }
    return this.#code.value
  }

  #redeem(input: string): boolean {
    const code = this.#code
    if (!code || code.expires <= Date.now()) return false
    if (input !== code.value) {
      if (++code.attempts >= MAX_ATTEMPTS) this.#code = null
      return false
    }
    this.#code = null
    return true
  }

  #accept(ws: WebSocket) {
    const pairTimer = setTimeout(() => ws.close(1008), PAIR_TIMEOUT_MS)
    ws.on('error', () => ws.terminate())
    ws.on('close', () => {
      clearTimeout(pairTimer)
      if (this.#tab !== ws) return
      this.#tab = null
      for (const waiting of this.#waiting.values()) waiting.reject(new BridgeError('disconnected'))
      this.#waiting.clear()
    })
    ws.on('message', (data) => {
      const message = parse(data.toString())
      if (!message) {
        ws.close(1008)
        return
      }
      if (this.#tab === ws) {
        if (message.type === 'pair') {
          ws.close(1008)
          return
        }
        const waiting = this.#waiting.get(message.requestId)
        if (waiting?.type !== message.type) return
        this.#waiting.delete(message.requestId)
        waiting.resolve(message)
        return
      }
      if (message.type !== 'pair') {
        ws.close(1008)
        return
      }
      const reason = this.#tab ? 'busy' : this.#redeem(message.code) ? null : 'invalid_code'
      if (reason) {
        refuse(ws, reason)
        return
      }
      clearTimeout(pairTimer)
      this.#tab = ws
      send(ws, { type: 'paired' })
    })
  }
}

function send(ws: WebSocket, message: ServerMessage) {
  ws.send(JSON.stringify(message))
}

/**
 * Says why and closes, without reading anything from the tab. A browser hides the status of a
 * refused WebSocket, so without this the tab could not tell a wrong address from a closed Claude.
 */
function refuse(ws: WebSocket, reason: Extract<ServerMessage, { type: 'pair_error' }>['reason']) {
  ws.on('error', () => ws.terminate())
  send(ws, { type: 'pair_error', reason })
  ws.close(1008)
}

const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)

function parse(text: string): TabMessage | null {
  try {
    return TabMessage.parse(JSON.parse(text))
  } catch {
    return null
  }
}
