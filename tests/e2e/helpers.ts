import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { expect, type BrowserContext, type Page } from '@playwright/test'
import type { Target } from './targets.ts'

/** `origins` is what the MCP server accepts, the address of the app when left out. */
export async function connectClient({ onUrl, bridgePort }: Target, origins = onUrl) {
  const client = new Client({ name: 'e2e', version: '0' })
  await client.connect(
    new StdioClientTransport({
      command: 'node',
      args: ['packages/playground-mcp/dist/cli.js'],
      env: {
        PATH: process.env.PATH ?? '',
        PLAYGROUND_ORIGINS: origins,
        PLAYGROUND_PORT: String(bridgePort),
      },
      stderr: 'ignore',
    }),
  )
  return client
}

export async function callTool(client: Client, name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args })
  const text = (result.content as { text: string }[])[0]?.text ?? ''
  try {
    return JSON.parse(text)
  } catch {
    return { raw: text, isError: result.isError }
  }
}

export async function readPairingCode({ bridgePort }: Pick<Target, 'bridgePort'>) {
  const html = await (await fetch(`http://127.0.0.1:${bridgePort}/pair`)).text()
  const code = /id="code"[^>]*>([A-Z2-9]{8})</.exec(html)?.[1]
  if (!code) throw new Error('No pairing code on the page')
  return code
}

/** The panel starts collapsed. Tests that are not about that begin with it open. */
export const startWithPanelOpen = (context: BrowserContext) =>
  context.addInitScript(() => {
    if (!sessionStorage.getItem('playground:open')) sessionStorage.setItem('playground:open', '1')
  })

export const openTab = (page: Page, name: 'Kịch bản' | 'Test case' | 'Nhật ký' | 'Claude') =>
  page.getByRole('navigation', { name: 'Các mục' }).getByRole('button', { name }).click()

/** `scenario` is an id or a name. */
export async function runScenario(page: Page, scenario: string) {
  await openTab(page, 'Kịch bản')
  const items = page.locator('[data-scenario]')
  const isId = /^[a-z0-9-]+$/.test(scenario)
  const item = isId
    ? page.locator(`[data-scenario="${scenario}"]`)
    : items.filter({ hasText: scenario })
  await item.waitFor({ state: 'attached' })
  // Scenarios that change nothing on the open page are folded.
  if (!(await item.isVisible())) await unfold(page, 'Kịch bản cho màn hình khác')
  await item.click()
}

/** Opens a part of the editor that is folded, in the API or list that is open. */
export const unfold = (page: Page, title: string) =>
  page.locator('summary').filter({ hasText: title, visible: true }).click()

export const running = (page: Page) => page.locator('[data-scenario][aria-current]')
export const expectRunning = (page: Page, id: string) =>
  expect(running(page)).toHaveAttribute('data-scenario', id)

/** Opens the log and returns it. */
export async function openLog(page: Page) {
  await openTab(page, 'Nhật ký')
  return page.getByRole('region', { name: 'Nhật ký gọi API' })
}

/** The rows of the list as text, instead of the table. The list has to be unfolded. */
export async function showJson(page: Page, fixture = 'users') {
  const choice = page.getByRole('group', { name: `Cách sửa ${fixture}` })
  await choice.getByRole('button', { name: 'JSON' }).click()
  return page.getByLabel(`Danh sách ${fixture} (JSON)`)
}

export async function pair(page: Page, code: string) {
  await openTab(page, 'Claude')
  await page.getByLabel('Mã ghép').fill(code)
  await page.getByRole('button', { name: 'Kết nối' }).click()
}
