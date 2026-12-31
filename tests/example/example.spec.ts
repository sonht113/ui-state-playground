import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { expect, test } from '@playwright/test'
import { callTool, pair, readPairingCode, runScenario, startWithPanelOpen } from '../e2e/helpers.ts'
import { serve } from '../support/serve.ts'
import { OUTSIDE } from './outside.ts'
import { BRIDGE_PORT, DEV_URL } from './playwright.config.ts'

const EXAMPLE = join(OUTSIDE, 'example')
const build = (script: string) =>
  execFileSync('npm', ['run', script], { cwd: EXAMPLE, encoding: 'utf8', stdio: 'pipe' })
const start = (dist: string) =>
  serve({
    dist: join(EXAMPLE, dist),
    port: 0,
    api: () => ({ status: 200, body: [{ id: 9, title: 'Từ server thật' }] }),
    reset: () => {},
  })

test('chạy dev: ghép với Claude bằng lệnh của package đã cài, duyệt thì đổi', async ({
  page,
  context,
}) => {
  await startWithPanelOpen(context)
  const client = new Client({ name: 'example', version: '0' })
  await client.connect(
    new StdioClientTransport({
      command: join(EXAMPLE, 'node_modules/.bin/playground-mcp'),
      cwd: EXAMPLE,
      env: {
        PATH: process.env.PATH ?? '',
        PLAYGROUND_ORIGINS: DEV_URL,
        PLAYGROUND_PORT: String(BRIDGE_PORT),
      },
    }),
  )
  try {
    await page.goto(DEV_URL)
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2)
    await pair(page, await readPairingCode({ bridgePort: BRIDGE_PORT }))
    await expect(page.getByTestId('connection')).toHaveText('Đã ghép với Claude')
    await callTool(client, 'apply_scenario', { preset: 'empty' })
    await page.getByRole('button', { name: 'Xác nhận' }).click()
    await expect(page.getByText('Chưa có việc nào.')).toBeVisible()
    expect((await callTool(client, 'get_scenario_state')).proposal.status).toBe('applied')
  } finally {
    await client.close()
  }
})

test('build test: đổi kịch bản trong panel, không gọi API thật', async ({
  page,
  context,
  request,
}) => {
  build('build:test')
  const server = await start('dist-test')
  try {
    await startWithPanelOpen(context)
    await page.goto(server.url)
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2)
    await runScenario(page, 'retry')
    await expect(page.getByRole('alert')).toContainText('Không tải được danh sách')
    await page.getByRole('button', { name: 'Thử lại', exact: true }).click()
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2)
    const counter = await request.get(`${server.url}/__test/counter`)
    expect(await counter.json()).toEqual({ apiRequests: 0 })

    // React 18 passes refs in another way, and focus depends on them.
    await page.getByRole('button', { name: 'Thu gọn' }).press('Escape')
    const launcher = page.getByRole('button', { name: 'Dữ liệu giả' })
    await expect(launcher).toBeFocused()
    await launcher.click()
    await page.getByRole('switch', { name: 'Dữ liệu giả' }).click()
    await expect(page.getByRole('main').getByRole('listitem')).toHaveText('Từ server thật')
  } finally {
    server.close()
  }
})

test('build thường: đúng kiểu TypeScript, gọi API thật, không có Playground', async ({ page }) => {
  build('build')
  const server = await start('dist')
  try {
    await page.goto(server.url)
    await expect(page.getByText('Từ server thật')).toBeVisible()
    await expect(page.getByLabel('Playground')).toHaveCount(0)
  } finally {
    server.close()
  }
  const files = readdirSync(join(EXAMPLE, 'dist'), { recursive: true, withFileTypes: true }).filter(
    (file) => file.isFile(),
  )
  expect(files.length).toBeGreaterThan(1)
  for (const file of files) {
    expect(file.name).not.toBe('mockServiceWorker.js')
    expect(readFileSync(join(file.parentPath, file.name), 'utf8')).not.toMatch(
      /4319|mockServiceWorker|Viết báo cáo lỗi/,
    )
  }
})

test('package có giấy phép của mình và của thư viện đi kèm', () => {
  for (const name of ['core', 'mcp']) {
    const folder = join(EXAMPLE, 'node_modules/@ui-state-playground', name)
    expect(existsSync(join(folder, 'LICENSE'))).toBe(true)
    expect(existsSync(join(folder, 'dist/THIRD-PARTY-LICENSES.txt'))).toBe(true)
  }
})
