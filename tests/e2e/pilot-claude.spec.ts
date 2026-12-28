import { expect, test } from '@playwright/test'
import { callTool, connectClient, pair, readPairingCode, startWithPanelOpen } from './helpers.ts'
import { PILOT } from './targets.ts'

test.use({ baseURL: PILOT.onUrl })

test.beforeEach(async ({ context, request }) => {
  await startWithPanelOpen(context)
  await request.post('/__test/reset')
})

test('đổi kịch bản khi đang lọc, bỏ cache cũ, không lọt request thật', async ({
  page,
  request,
}) => {
  const client = await connectClient(PILOT)
  try {
    await page.goto('/users')
    await expect(page.getByTestId('total')).toHaveText('2 thành viên')
    await page.getByLabel('Tìm theo tên').fill('lan')
    await expect(page.getByTestId('total')).toHaveText('1 thành viên')

    await pair(page, await readPairingCode(PILOT))
    await expect(page.getByTestId('connection')).toHaveText('Đã ghép với Claude')
    await callTool(client, 'apply_scenario', { preset: 'empty' })
    await page.getByRole('button', { name: 'Xác nhận' }).click()
    await expect(page.getByTestId('proposal')).toHaveText('đã áp dụng')
    await expect(page.getByTestId('total')).toHaveText('0 thành viên')
    expect((await callTool(client, 'get_scenario_state')).proposal.status).toBe('applied')
    // The unfiltered page was cached with two people before the switch.
    await page.getByLabel('Tìm theo tên').fill('')
    await expect(page.getByTestId('total')).toHaveText('0 thành viên')
    expect((await (await request.get('/__test/counter')).json()).apiRequests).toBe(0)
  } finally {
    await client.close()
  }
})

test('đang tải dữ liệu mới thì không từ chối hay đề xuất chồng được', async ({ page }) => {
  const client = await connectClient(PILOT)
  const status = async () => (await callTool(client, 'get_scenario_state')).proposal?.status
  // Holds API requests until release() is called in the page.
  const holdRequests = () =>
    page.evaluate(() => {
      const { fetch } = window
      const held = new Promise<void>((resolve) => Object.assign(window, { release: resolve }))
      window.fetch = async (...args) => {
        if (String(args[0]).startsWith('/api/')) await held
        return fetch(...args)
      }
    })
  const release = () => page.evaluate(() => (window as unknown as { release(): void }).release())
  try {
    await page.goto('/users')
    await expect(page.getByTestId('total')).toHaveText('2 thành viên')
    await pair(page, await readPairingCode(PILOT))
    await expect(page.getByTestId('connection')).toHaveText('Đã ghép với Claude')

    await callTool(client, 'apply_scenario', { preset: 'empty' })
    await holdRequests()
    await page.getByRole('button', { name: 'Xác nhận' }).click()
    await expect(page.getByTestId('proposal')).toHaveText('đang áp dụng…')
    await expect(page.getByRole('button', { name: 'Từ chối' })).toHaveCount(0)
    expect(await status()).toBe('applying')
    expect((await callTool(client, 'apply_scenario', { preset: 'normal' })).status).toBe('busy')
    await release()
    await expect(page.getByTestId('proposal')).toHaveText('đã áp dụng')
    expect(await status()).toBe('applied')

    // Disconnecting does not undo an approved change, so it must not read as cancelled.
    await callTool(client, 'apply_scenario', { preset: 'normal' })
    await holdRequests()
    await page.getByRole('button', { name: 'Xác nhận' }).click()
    await page.getByRole('button', { name: 'Ngắt kết nối' }).click()
    await expect(page.getByTestId('connection')).toHaveText('Chưa ghép.')
    await expect(page.getByTestId('proposal')).toHaveText('đang áp dụng…')
    await release()
    await expect(page.getByTestId('proposal')).toHaveText('đã áp dụng')
    await expect(page.getByTestId('total')).toHaveText('2 thành viên')
  } finally {
    await client.close()
  }
})

test('màn hình không dùng API đó thì nói rõ là chưa thấy thay đổi', async ({ page }) => {
  const client = await connectClient(PILOT)
  try {
    await page.goto('/khong-co-trang-nay')
    await pair(page, await readPairingCode(PILOT))
    await expect(page.getByTestId('connection')).toHaveText('Đã ghép với Claude')
    await callTool(client, 'apply_scenario', { preset: 'empty' })
    await page.getByRole('button', { name: 'Xác nhận' }).click()
    await expect(page.getByTestId('proposal')).toContainText('màn hình này không dùng')
    expect((await callTool(client, 'get_scenario_state')).proposal.status).toBe('applied_unused')
    await page.getByRole('link', { name: 'Thành viên' }).click()
    await expect(page.getByTestId('total')).toHaveText('0 thành viên')
  } finally {
    await client.close()
  }
})
