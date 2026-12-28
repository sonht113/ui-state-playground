import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import type { BrowserContext, Page } from '@playwright/test'
import type { Target } from './targets.ts'

export async function connectClient({ onUrl, bridgePort }: Target) {
  const client = new Client({ name: 'e2e', version: '0' })
  await client.connect(
    new StdioClientTransport({
      command: 'node',
      args: ['packages/playground-mcp/dist/cli.js'],
      env: {
        PATH: process.env.PATH ?? '',
        PLAYGROUND_ORIGINS: onUrl,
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

export async function pair(page: Page, code: string) {
  await page.getByLabel('Mã ghép').fill(code)
  await page.getByRole('button', { name: 'Kết nối' }).click()
}
