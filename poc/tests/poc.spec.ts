import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { request as httpRequest } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { expect, test, type Page } from '@playwright/test'
import { WebSocket } from 'ws'

const BRIDGE = 'http://127.0.0.1:4319'
const ORIGIN = 'http://localhost:5173'
let client: Client

async function startClient() {
  const next = new Client({ name: 'poc-test', version: '0' })
  await next.connect(
    new StdioClientTransport({ command: 'node', args: ['server/mcp.ts'], stderr: 'ignore' }),
  )
  return next
}

async function call(name: string, args: Record<string, unknown> = {}, from = client) {
  const result = await from.callTool({ name, arguments: args })
  const text = (result.content as { text: string }[])[0]!.text
  try {
    return JSON.parse(text)
  } catch {
    return { raw: text, isError: result.isError }
  }
}

const readCode = async () =>
  /id="code"[^>]*>([A-Z2-9]{8})</.exec(await (await fetch(`${BRIDGE}/pair`)).text())?.[1]

const rows = (page: Page) => page.locator('main li')

async function pair(page: Page, code: string) {
  await page.getByLabel('Mã ghép').fill(code)
  await page.getByRole('button', { name: 'Kết nối' }).click()
}

const socketResult = (options: { origin: string; host?: string }, message?: object) =>
  new Promise<string>((resolve) => {
    const ws = new WebSocket('ws://127.0.0.1:4319/', {
      origin: options.origin,
      headers: options.host ? { host: options.host } : {},
    })
    ws.on('open', () => (message ? ws.send(JSON.stringify(message)) : resolve('open')))
    ws.on('message', (data) => resolve(data.toString()))
    ws.on('unexpected-response', (_req, res) => resolve(`http ${res.statusCode}`))
    ws.on('close', (code) => resolve(`close ${code}`))
    ws.on('error', () => {})
  })

test.beforeEach(async ({ request }) => {
  client = await startClient()
  await request.delete('/__test/counter')
})
test.afterEach(() => client.close())

test('bộ đếm tăng khi tắt mock, bằng 0 khi bật mock', async ({ page, request }) => {
  const count = async () => (await (await request.get('/__test/counter')).json()).apiRequests
  await page.goto('/?real')
  await expect(rows(page)).toHaveText(['1 · Dữ liệu từ server test'])
  expect(await count()).toBe(1)

  await request.delete('/__test/counter')
  await page.goto('/')
  await expect(rows(page)).toHaveCount(2)
  const status = await page.evaluate(async () => (await fetch('/api/other', { method: 'PUT' })).status)
  expect(status).toBe(501)
  expect(await count()).toBe(0)
})

test('từ chối rồi duyệt chỉ đổi tab đã ghép', async ({ context, request }) => {
  const a = await context.newPage()
  const b = await context.newPage()
  await a.goto('/')
  await b.goto('/')
  await expect(rows(a)).toHaveCount(2)
  await expect(rows(b)).toHaveCount(2)

  expect((await client.listTools()).tools.map((tool) => tool.name).sort()).toEqual([
    'apply_scenario', 'get_scenario_state', 'list_endpoints',
  ])
  expect((await call('list_endpoints')).status).toBe('disconnected')

  const code = (await readCode())!
  await pair(a, code)
  await expect(a.getByTestId('connection')).toHaveText('Đã ghép với Claude')
  const endpoints = await call('list_endpoints')
  expect(endpoints).toEqual({
    endpoints: [{ alias: 'users.list', method: 'GET', presets: ['normal', 'empty'] }],
  })

  // Reject.
  expect(await call('apply_scenario', { preset: 'empty' })).toEqual({ status: 'pending', preset: 'empty' })
  expect((await call('apply_scenario', { preset: 'normal' })).status).toBe('busy')
  await expect(rows(a)).toHaveCount(2)
  await a.getByRole('button', { name: 'Từ chối' }).click()
  expect(await call('get_scenario_state')).toEqual({
    status: 'connected', preset: 'normal', rowCount: 2, proposal: { preset: 'empty', status: 'rejected' },
  })
  await expect(rows(a)).toHaveCount(2)

  // Approve.
  await call('apply_scenario', { preset: 'empty' })
  expect((await call('get_scenario_state')).proposal.status).toBe('pending')
  await a.getByRole('button', { name: 'Xác nhận' }).click()
  await expect(a.getByTestId('proposal')).toHaveText('đã áp dụng')
  await expect(rows(a)).toHaveCount(0)
  expect(await call('get_scenario_state')).toEqual({
    status: 'connected', preset: 'empty', rowCount: 0, proposal: { preset: 'empty', status: 'applied' },
  })
  await b.getByRole('button', { name: 'Tải lại danh sách' }).click()
  await expect(rows(b)).toHaveCount(2)

  // A second tab cannot take over, and a used code stays dead after disconnecting.
  await pair(b, code)
  await expect(b.getByRole('alert')).toContainText('tab khác')
  await call('apply_scenario', { preset: 'normal' })
  await a.getByRole('button', { name: 'Ngắt kết nối' }).click()
  await expect(a.getByTestId('proposal')).toHaveText('đã hủy do mất kết nối')
  await expect(rows(a)).toHaveCount(0)
  expect((await call('get_scenario_state')).status).toBe('disconnected')
  await pair(a, code)
  await expect(a.getByRole('alert')).toContainText('Mã sai')

  expect((await (await request.get('/__test/counter')).json()).apiRequests).toBe(0)
})

test('chặn Origin, Host lạ, tham số sai và đoán mã', async () => {
  expect(await socketResult({ origin: 'https://evil.example' })).toBe('http 403')
  expect(await socketResult({ origin: ORIGIN, host: 'evil.example:4319' })).toBe('http 403')
  const rebound = await new Promise((resolve) =>
    httpRequest(`${BRIDGE}/pair`, { headers: { host: 'evil.example' } }, (res) => resolve(res.statusCode)).end(),
  )
  expect(rebound).toBe(404)
  expect(await socketResult({ origin: ORIGIN }, { type: 'get_state' })).toBe('close 1008')
  expect((await call('apply_scenario', { preset: 'https://evil.example' })).isError).toBe(true)

  const code = (await readCode())!
  for (let i = 0; i < 5; i++) {
    expect(await socketResult({ origin: ORIGIN }, { type: 'pair', code: 'WRONG' })).toContain('invalid_code')
  }
  expect(await socketResult({ origin: ORIGIN }, { type: 'pair', code })).toContain('invalid_code')
  expect(await readCode()).not.toBe(code)
})

test('client thứ hai báo cổng bận, dùng được khi client đầu đóng', async () => {
  const second = await startClient()
  try {
    expect((await call('get_scenario_state', {}, second)).status).toBe('port_busy')
    await client.close()
    await expect.poll(async () => (await call('get_scenario_state', {}, second)).status).toBe('disconnected')
  } finally {
    await second.close()
  }
})

test('thiếu worker thì dừng app, không gọi API thật', async ({ page, context, request }) => {
  await context.route('**/mockServiceWorker.js', (route) => route.fulfill({ status: 404 }))
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('app test đã dừng')
  expect((await (await request.get('/__test/counter')).json()).apiRequests).toBe(0)
})

test('build không có cờ thì không chứa Playground', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'poc-prod-'))
  try {
    const env = { ...process.env, VITE_PLAYGROUND: '' }
    execFileSync('pnpm', ['exec', 'vite', 'build', '--outDir', outDir, '--emptyOutDir'], { env, stdio: 'ignore' })
    const files = readdirSync(outDir, { recursive: true, withFileTypes: true }).filter((file) => file.isFile())
    expect(files.length).toBeGreaterThan(1)
    for (const file of files) {
      expect(file.name).not.toBe('mockServiceWorker.js')
      expect(readFileSync(join(file.parentPath, file.name), 'utf8')).not.toMatch(/4319|Lan Hương|mockServiceWorker|__test/)
    }
  } finally {
    rmSync(outDir, { recursive: true, force: true })
  }
})
