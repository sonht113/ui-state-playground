import { request as httpRequest } from 'node:http'
import type { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { expect, test, type Page } from '@playwright/test'
import { WebSocket } from 'ws'
import {
  callTool,
  connectClient,
  openTab,
  pair,
  readPairingCode,
  startWithPanelOpen,
} from './helpers.ts'
import { DEMO } from './targets.ts'

const { bridgePort: BRIDGE_PORT, onUrl: ON_URL } = DEMO
const BRIDGE = `http://127.0.0.1:${BRIDGE_PORT}`
const ORIGIN = ON_URL
let client: Client

test.use({ baseURL: ON_URL })

const startClient = () => connectClient(DEMO)
const readCode = () => readPairingCode(DEMO)
const call = (name: string, args: Record<string, unknown> = {}, from = client) =>
  callTool(from, name, args)
const rows = (page: Page) => page.locator('main li span')

const socketResult = (options: { origin?: string; host?: string }, message?: object) =>
  new Promise<string>((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${BRIDGE_PORT}/`, {
      origin: options.origin,
      headers: options.host ? { host: options.host } : {},
    })
    ws.on('open', () => (message ? ws.send(JSON.stringify(message)) : resolve('open')))
    ws.on('message', (data) => resolve(data.toString()))
    ws.on('unexpected-response', (_req, res) => resolve(`http ${res.statusCode}`))
    ws.on('close', (code) => resolve(`close ${code}`))
    ws.on('error', () => {})
  })

test.beforeEach(async ({ context, request }) => {
  await startWithPanelOpen(context)
  client = await startClient()
  await request.post('/__test/reset')
})
test.afterEach(() => client.close())

test('từ chối rồi duyệt chỉ đổi tab đã ghép', async ({ context, request }) => {
  const a = await context.newPage()
  const b = await context.newPage()
  await a.goto('/')
  await b.goto('/')
  await expect(rows(a)).toHaveCount(2)
  await expect(rows(b)).toHaveCount(2)

  expect((await client.listTools()).tools.map((tool) => tool.name).sort()).toEqual([
    'apply_scenario',
    'get_scenario_state',
    'list_endpoints',
  ])
  expect((await call('list_endpoints')).status).toBe('disconnected')

  const code = await readCode()
  await pair(a, code)
  await expect(a.getByTestId('connection')).toHaveText('Đã ghép với Claude')
  const endpoints = await call('list_endpoints')
  expect(endpoints).toEqual({
    endpoints: [
      { alias: 'users.list', method: 'GET' },
      { alias: 'users.delete', method: 'DELETE' },
    ],
    presets: [
      { id: 'normal', name: 'Bình thường' },
      { id: 'empty', name: 'Danh sách rỗng' },
      { id: 'slow', name: 'Tải chậm 3 giây' },
      { id: 'delete-forbidden', name: 'Không có quyền xóa' },
      { id: 'users-delete-retry', name: 'Xóa thất bại một lần rồi thành công' },
    ],
  })

  expect((await call('apply_scenario', { preset: 'missing' })).status).toBe('unknown_preset')

  // Reject.
  expect(await call('apply_scenario', { preset: 'empty' })).toEqual({
    status: 'pending',
    preset: 'empty',
  })
  expect((await call('apply_scenario', { preset: 'normal' })).status).toBe('busy')
  await expect(rows(a)).toHaveCount(2)
  await a.getByRole('button', { name: 'Từ chối' }).click()
  expect(await call('get_scenario_state')).toEqual({
    status: 'connected',
    preset: 'normal',
    rows: { users: 2 },
    proposal: { preset: 'empty', status: 'rejected' },
  })
  await expect(rows(a)).toHaveCount(2)

  // Approve.
  await call('apply_scenario', { preset: 'empty' })
  expect((await call('get_scenario_state')).proposal.status).toBe('pending')
  await a.getByRole('button', { name: 'Xác nhận' }).click()
  await expect(a.getByTestId('proposal')).toHaveText('đã áp dụng')
  await expect(rows(a)).toHaveCount(0)
  expect(await call('get_scenario_state')).toEqual({
    status: 'connected',
    preset: 'empty',
    rows: { users: 0 },
    proposal: { preset: 'empty', status: 'applied' },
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
  expect(await socketResult({})).toBe('http 403')
  expect(await socketResult({ origin: ORIGIN, host: `evil.example:${BRIDGE_PORT}` })).toBe(
    'http 403',
  )
  const rebound = await new Promise((resolve) =>
    httpRequest(`${BRIDGE}/pair`, { headers: { host: 'evil.example' } }, (res) => {
      // Left unread, the connection stays open and Windows resets it when the server stops.
      res.resume()
      resolve(res.statusCode)
    }).end(),
  )
  expect(rebound).toBe(404)
  expect(await socketResult({ origin: ORIGIN }, { type: 'get_state' })).toBe('close 1008')
  expect((await call('apply_scenario', { preset: 'https://evil.example' })).isError).toBe(true)

  const code = await readCode()
  for (let i = 0; i < 5; i++) {
    expect(await socketResult({ origin: ORIGIN }, { type: 'pair', code: 'WRONG' })).toContain(
      'invalid_code',
    )
  }
  expect(await socketResult({ origin: ORIGIN }, { type: 'pair', code })).toContain('invalid_code')
  expect(await readCode()).not.toBe(code)
})

test('địa chỉ chưa khai báo: có mã đúng cũng không ghép được, và không làm mất mã', async ({
  page,
}) => {
  const code = await readCode()
  // Only the reason comes back. The addresses that are accepted stay on the pairing page.
  expect(
    JSON.parse(await socketResult({ origin: 'https://evil.example' }, { type: 'pair', code })),
  ).toEqual({ type: 'pair_error', reason: 'unknown_origin' })
  expect((await call('get_scenario_state')).status).toBe('disconnected')

  await page.goto('/')
  await pair(page, code)
  await expect(page.getByTestId('connection')).toHaveText('Đã ghép với Claude')
})

test('panel nói rõ địa chỉ nào chưa khai báo và cách thêm', async ({ page }) => {
  await client.close()
  client = await connectClient(DEMO, 'http://localhost:9998,https://test.example')
  await page.goto(`${BRIDGE}/pair`)
  await expect(page.locator('#origins li')).toHaveText([
    'http://localhost:9998',
    'https://test.example',
  ])

  const code = await readCode()
  await page.goto('/')
  await pair(page, code)
  const problem = page.getByRole('alert')
  await expect(problem).toContainText(`Claude chưa nhận địa chỉ của trang này: ${ORIGIN}`)
  await expect(problem.locator('pre')).toHaveText(
    `claude mcp remove playground\nclaude mcp add playground --env PLAYGROUND_ORIGINS=${ORIGIN} --env PLAYGROUND_PORT=${BRIDGE_PORT} -- npx -y @ui-state-playground/mcp@beta`,
  )
  // The panel scrolls to it, so the way out is on screen.
  await expect(problem.getByRole('button', { name: 'Sao chép lệnh khai báo lại' })).toBeInViewport()
  await expect(page.getByTestId('connection')).toHaveText('Chưa ghép.')
  expect((await call('get_scenario_state')).status).toBe('disconnected')
})

test('Claude chưa chạy thì panel chỉ cách tìm nguyên nhân', async ({ page }) => {
  await client.close()
  await page.goto('/')
  await pair(page, 'ABCDEFGH')
  const problem = page.getByRole('alert')
  await expect(problem).toContainText(`Không kết nối được MCP server ở cổng ${BRIDGE_PORT}`)
  await expect(problem).toContainText('Claude chưa chạy hoặc chưa khai báo')
  await expect(problem).toContainText(ORIGIN)
})

test('client thứ hai báo cổng bận, dùng được khi client đầu đóng', async () => {
  const second = await startClient()
  try {
    expect((await call('get_scenario_state', {}, second)).status).toBe('port_busy')
    await client.close()
    await expect
      .poll(async () => (await call('get_scenario_state', {}, second)).status)
      .toBe('disconnected')
  } finally {
    await second.close()
  }
})

test('file mẫu của plan: Claude đề xuất, xóa lỗi 500 rồi 204, chạy lại từ đầu', async ({
  page,
  request,
}) => {
  await page.goto('/')
  await pair(page, await readCode())
  await expect(page.getByTestId('connection')).toHaveText('Đã ghép với Claude')
  await call('apply_scenario', { preset: 'users-delete-retry' })
  const proposal = page.getByRole('region', { name: 'Đề xuất từ Claude' })
  await expect(proposal).toContainText('users.delete id=42: 500 sau 300 ms → 204 sau 100 ms')
  await page.getByRole('button', { name: 'Xác nhận' }).click()
  await expect(page.getByTestId('proposal')).toHaveText('đã áp dụng')

  await openTab(page, 'Kịch bản')
  const status = () =>
    page.evaluate(async () => (await fetch('/api/users/42', { method: 'DELETE' })).status)
  for (let run = 0; run < 3; run++) {
    await page.getByRole('button', { name: 'Xóa Lan Hương', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText('Không xóa được Lan Hương')
    await expect(rows(page)).toHaveText(['7 · Minh Anh', '42 · Lan Hương'])
    expect((await call('get_scenario_state')).rows).toEqual({ users: 2 })

    await page.getByRole('button', { name: 'Thử lại', exact: true }).click()
    await expect(rows(page)).toHaveText(['7 · Minh Anh'])
    expect((await call('get_scenario_state')).rows).toEqual({ users: 1 })
    expect(await status()).toBe(501)

    await page.getByRole('button', { name: 'Chạy lại' }).click()
    await expect(rows(page)).toHaveText(['7 · Minh Anh', '42 · Lan Hương'])
  }
  expect((await (await request.get('/__test/counter')).json()).apiRequests).toBe(0)
})

test('Claude bị đóng giữa chừng thì tab nói lý do', async ({ page }) => {
  await page.goto('/')
  await pair(page, await readCode())
  await expect(page.getByTestId('connection')).toHaveText('Đã ghép với Claude')
  await client.close()
  await expect(page.getByRole('alert')).toContainText('Claude đã đóng')
  await expect(page.getByTestId('connection')).toHaveText('Chưa ghép.')
})
