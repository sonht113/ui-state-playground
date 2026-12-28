import { readdirSync, readFileSync } from 'node:fs'
import { request as httpRequest } from 'node:http'
import { join } from 'node:path'
import type { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { expect, type Page, test } from '@playwright/test'
import { WebSocket } from 'ws'
import { callTool, connectClient, pair, readPairingCode, startWithPanelOpen } from './helpers.ts'
import { DEMO } from './targets.ts'

const { bridgePort: BRIDGE_PORT, onUrl: ON_URL, offUrl: OFF_URL } = DEMO
const BRIDGE = `http://127.0.0.1:${BRIDGE_PORT}`
const ORIGIN = ON_URL
let client: Client

test.use({ baseURL: ON_URL })

const startClient = () => connectClient(DEMO)
const readCode = () => readPairingCode(DEMO)
const call = (name: string, args: Record<string, unknown> = {}, from = client) =>
  callTool(from, name, args)
const rows = (page: Page) => page.locator('main li span')

const socketResult = (options: { origin: string; host?: string }, message?: object) =>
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

test('bộ đếm tăng khi tắt mock, bằng 0 khi bật mock', async ({ page, request }) => {
  const count = async () => (await (await request.get('/__test/counter')).json()).apiRequests
  await page.goto('/?real')
  await expect(rows(page)).toHaveText(['1 · Server test 1', '2 · Server test 2'])
  expect(await count()).toBe(1)

  await request.post('/__test/reset')
  await page.goto('/')
  await expect(rows(page)).toHaveCount(2)
  const status = await page.evaluate(
    async () => (await fetch('/api/other', { method: 'PUT' })).status,
  )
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
  expect(await socketResult({ origin: 'https://evil.example' })).toBe('http 403')
  expect(await socketResult({ origin: ORIGIN, host: `evil.example:${BRIDGE_PORT}` })).toBe(
    'http 403',
  )
  const rebound = await new Promise((resolve) =>
    httpRequest(`${BRIDGE}/pair`, { headers: { host: 'evil.example' } }, (res) =>
      resolve(res.statusCode),
    ).end(),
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

test('thiếu worker thì dừng app, không gọi API thật', async ({ page, context, request }) => {
  await context.route('**/mockServiceWorker.js', (route) => route.fulfill({ status: 404 }))
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('app test đã dừng')
  expect((await (await request.get('/__test/counter')).json()).apiRequests).toBe(0)
})

test('worker không bao giờ sẵn sàng thì báo lỗi, không để trang trắng', async ({
  page,
  context,
  request,
}) => {
  await context.route('**/mockServiceWorker.js', () => {})
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('Service worker chưa sẵn sàng', {
    timeout: 15_000,
  })
  expect((await (await request.get('/__test/counter')).json()).apiRequests).toBe(0)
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

  const status = () =>
    page.evaluate(async () => (await fetch('/api/users/42', { method: 'DELETE' })).status)
  for (let run = 0; run < 3; run++) {
    await page.getByRole('button', { name: 'Xóa Lan Hương' }).click()
    await expect(page.getByRole('alert')).toContainText('Không xóa được Lan Hương')
    await expect(rows(page)).toHaveText(['7 · Minh Anh', '42 · Lan Hương'])
    expect((await call('get_scenario_state')).rows).toEqual({ users: 2 })

    await page.getByRole('button', { name: 'Thử lại' }).click()
    await expect(rows(page)).toHaveText(['7 · Minh Anh'])
    expect((await call('get_scenario_state')).rows).toEqual({ users: 1 })
    expect(await status()).toBe(501)

    await page.getByRole('button', { name: 'Chạy lại' }).click()
    await expect(rows(page)).toHaveText(['7 · Minh Anh', '42 · Lan Hương'])
  }
  expect((await (await request.get('/__test/counter')).json()).apiRequests).toBe(0)
})

test('xóa ngoài kịch bản bị chặn, nhật ký nói rõ lý do', async ({ page, request }) => {
  await page.goto('/')
  await page.getByLabel('Kịch bản').selectOption('users-delete-retry')
  await page.getByRole('button', { name: 'Xóa Minh Anh' }).click()
  await expect(page.getByRole('alert')).toContainText('Không xóa được Minh Anh')
  await expect(rows(page)).toHaveCount(2)
  await expect(page.getByRole('region', { name: 'Nhật ký gọi API' })).toContainText(
    '501, ngoài kịch bản',
  )
  expect((await (await request.get('/__test/counter')).json()).apiRequests).toBe(0)
})

test('cùng một file: UI bị lỗi mất dòng ở 500, UI đã sửa chỉ mất dòng ở 204', async ({ page }) => {
  await page.goto('/')
  const log = page.getByRole('region', { name: 'Nhật ký gọi API' })
  const remove = async (name: string) => {
    await page.getByRole('button', { name, exact: true }).click()
  }
  await page.getByLabel('Kịch bản').selectOption('users-delete-retry')
  await page.getByLabel('Dùng bản UI bị lỗi').check()
  await remove('Xóa Lan Hương')
  await expect(log.getByRole('row').nth(1)).toContainText('500')
  await expect(rows(page)).toHaveText(['7 · Minh Anh'])

  await page.getByLabel('Dùng bản UI bị lỗi').uncheck()
  await page.getByRole('button', { name: 'Chạy lại' }).click()
  await expect(rows(page)).toHaveCount(2)
  await remove('Xóa Lan Hương')
  await expect(page.getByRole('alert')).toContainText('Không xóa được Lan Hương')
  await expect(rows(page)).toHaveCount(2)
  await remove('Thử lại')
  await expect(rows(page)).toHaveText(['7 · Minh Anh'])
  // Newest first: the reload after the 204, then both deletes.
  await expect(log.getByRole('row')).toHaveCount(5)
  await expect(log.getByRole('row').nth(2)).toContainText('users.delete2204')
  await expect(log.getByRole('row').nth(3)).toContainText('users.delete1500')
})

test('Claude bị đóng giữa chừng thì tab nói lý do', async ({ page }) => {
  await page.goto('/')
  await pair(page, await readCode())
  await expect(page.getByTestId('connection')).toHaveText('Đã ghép với Claude')
  await client.close()
  await expect(page.getByRole('alert')).toContainText('Claude đã đóng')
  await expect(page.getByTestId('connection')).toHaveText('Chưa ghép.')
})

test('tắt Playground: app gọi API thật và xóa được', async ({ page, request }) => {
  await request.post(`${OFF_URL}/__test/reset`)
  await page.goto(OFF_URL)
  await expect(rows(page)).toHaveText(['1 · Server test 1', '2 · Server test 2'])
  await expect(page.getByLabel('Playground')).toHaveCount(0)
  await page.getByRole('button', { name: 'Xóa Server test 2' }).click()
  await expect(rows(page)).toHaveText(['1 · Server test 1'])
  // GET, DELETE, GET.
  expect((await (await request.get(`${OFF_URL}/__test/counter`)).json()).apiRequests).toBe(3)
  expect(
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
  ).toBe(0)
})

test('sửa được khi app không khai báo cách tạo người dùng giả', async ({ page }) => {
  await page.goto(ON_URL)
  await page.getByRole('button', { name: 'Sửa', exact: true }).click()
  await page.locator('summary', { hasText: 'users: 2 dòng' }).click()
  await expect(page.getByRole('button', { name: 'Tạo và thay dữ liệu' })).toHaveCount(0)
  await page.getByLabel('Danh sách users (JSON)').fill('[{ "id": 1, "name": "Người mới" }]')
  // The rules of this scenario delete 7 and 42, which are gone now.
  await expect(page.getByText('Còn 2 lỗi')).toBeVisible()
  for (const id of [7, 42]) {
    const summary = page.locator('summary', { hasText: `id=${id}` })
    await summary.click()
    await page.getByRole('button', { name: `Bỏ API users.delete id=${id}` }).click()
  }
  await page.getByRole('button', { name: 'Áp dụng' }).click()
  await expect(page.getByText('Người mới')).toBeVisible()
})

test('build không có cờ thì không chứa Playground', () => {
  const files = readdirSync('apps/demo-react/dist', {
    recursive: true,
    withFileTypes: true,
  }).filter((file) => file.isFile())
  expect(files.length).toBeGreaterThan(1)
  for (const file of files) {
    expect(file.name).not.toBe('mockServiceWorker.js')
    expect(readFileSync(join(file.parentPath, file.name), 'utf8')).not.toMatch(
      /4319|Lan Hương|mockServiceWorker|__test|Tạo người dùng giả|田/,
    )
  }
})
