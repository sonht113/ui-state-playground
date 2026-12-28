import { type BrowserContext, expect, type Page, test } from '@playwright/test'
import { callTool, connectClient, pair, readPairingCode, startWithPanelOpen } from './helpers.ts'
import { EDITOR } from './targets.ts'

const { onUrl: ON } = EDITOR
const editor = (page: Page) => page.getByRole('region', { name: 'Sửa kịch bản' })
const apply = (page: Page) => page.getByRole('button', { name: 'Áp dụng' })
const rule = (page: Page, summary: string) =>
  editor(page)
    .locator('details')
    .filter({ has: page.locator('summary', { hasText: summary }) })
const turn = (page: Page, summary: string, number: number) =>
  rule(page, summary).getByRole('group', { name: `Lượt ${number}` })
const log = (page: Page) => page.getByRole('region', { name: 'Nhật ký gọi API' })

async function open(page: Page, context: BrowserContext, preset: string) {
  await startWithPanelOpen(context)
  // On the left it does not cover the delete buttons.
  await context.addInitScript(() => sessionStorage.setItem('playground:side', 'left'))
  await page.goto(`${ON}/users`)
  await page.getByLabel('Kịch bản').selectOption(preset)
  await expect(page.getByTestId('preset')).toHaveText(preset)
  await page.getByRole('button', { name: 'Sửa', exact: true }).click()
  await expect(page.getByLabel('Tên kịch bản')).toBeFocused()
}

test('thêm lượt lỗi, đổi thứ tự, áp dụng, tải lại vẫn còn bản nháp', async ({ page, context }) => {
  await open(page, context, 'normal')
  await rule(page, 'users.delete id=42').locator('summary').click()
  await rule(page, 'users.delete id=42').getByRole('button', { name: 'Thêm lượt' }).click()
  const added = turn(page, 'users.delete id=42', 2)
  await expect(added.getByLabel('Status')).toBeFocused()
  await added.getByLabel('Status').fill('409')
  await added.getByLabel('Nội dung').selectOption('JSON tự nhập')
  await added.getByLabel('JSON trả về').fill('{ "code": "CONFLICT" }')
  // The button that was pressed is disabled at the top, so focus goes to its neighbour.
  await added.getByRole('button', { name: 'Đưa lượt 2 lên trước' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Đưa lượt 1 xuống sau' })).toBeFocused()
  await expect(rule(page, 'users.delete id=42: 409 → 204 sau 100 ms')).toHaveCount(1)

  // Nothing has changed for the app yet.
  await expect(page.getByTestId('total')).toHaveText('2 thành viên')
  await apply(page).click()
  await expect(page.getByTestId('preset')).toHaveText('normal-edited')
  await expect(page.getByRole('button', { name: 'Sửa', exact: true })).toBeFocused()

  const remove = async () => {
    await page.getByRole('button', { name: 'Xóa Lan Hương' }).click()
    await expect(page.getByRole('alert')).toContainText('HTTP 409')
    await expect(page.getByTestId('total')).toHaveText('2 thành viên')
    await page.getByRole('button', { name: 'Thử lại' }).click()
    await expect(page.getByTestId('total')).toHaveText('1 thành viên')
  }
  await remove()
  await page.reload()
  await expect(page.getByTestId('preset')).toHaveText('normal-edited')
  await expect(page.getByTestId('total')).toHaveText('2 thành viên')
  await remove()

  // The original is still there, unchanged.
  await page.getByLabel('Kịch bản').selectOption('normal')
  await page.getByRole('button', { name: 'Xóa Lan Hương' }).click()
  await expect(page.getByTestId('total')).toHaveText('1 thành viên')
})

test('báo lỗi tại ô, không áp dụng được, kịch bản đang chạy giữ nguyên', async ({
  page,
  context,
}) => {
  await open(page, context, 'delete-retry')
  await rule(page, 'users.delete').locator('summary').click()
  const first = turn(page, 'users.delete', 1)
  const status = first.getByLabel('Status')
  await status.fill('99')
  await expect(status).toHaveAccessibleDescription('Phải từ 200.')
  await expect(status).toHaveAttribute('aria-invalid', 'true')
  await first.getByLabel('JSON trả về').fill('{ "code": }')
  await expect(first.getByLabel('JSON trả về')).toHaveAccessibleDescription(
    'JSON sai ở dòng 1, cột 11.',
  )
  await expect(apply(page)).toBeDisabled()
  await expect(editor(page).getByText('Còn 2 lỗi')).toBeVisible()

  // Folding the rule and the panel hides the field, not the mistake.
  await rule(page, 'users.delete').locator('summary').click()
  await expect(rule(page, 'users.delete').locator('summary')).toContainText('Có lỗi')
  await page.getByRole('button', { name: 'Thu gọn' }).click()
  await page.getByRole('button', { name: 'MOCK ĐANG BẬT' }).click()
  await page.getByRole('button', { name: 'Tới lỗi đầu tiên' }).click()
  await expect(status).toBeFocused()
  await expect(status).toHaveValue('99')

  // The scenario that runs meanwhile still answers with its own turns.
  await page.getByRole('button', { name: 'Xóa Lan Hương' }).click()
  await expect(page.getByRole('alert')).toContainText('HTTP 500')
  await page.getByRole('button', { name: 'Bỏ thay đổi' }).click()
  await expect(page.getByTestId('preset')).toHaveText('delete-retry')
  await expect(log(page).getByRole('row', { name: 'users.delete 1 500' })).toBeVisible()
})

test('hết chỗ lưu thì vẫn chạy bản nháp và báo sẽ mất khi tải lại', async ({ page, context }) => {
  await open(page, context, 'normal')
  await apply(page).click()
  await expect(page.getByTestId('preset')).toHaveText('normal-edited')
  await page.evaluate(() => {
    const { setItem } = Storage.prototype
    Storage.prototype.setItem = function (key, value) {
      if (key === 'playground:drafts') throw new DOMException('full', 'QuotaExceededError')
      setItem.call(this, key, value)
    }
  })
  await page.getByRole('button', { name: 'Sửa', exact: true }).click()
  await page.getByLabel('Tên kịch bản').fill('Bản mới')
  await apply(page).click()
  await expect(page.locator('option:checked', { hasText: 'Bản mới' })).toHaveCount(1)
  await expect(page.getByText('Bản nháp quá lớn để giữ lại')).toBeVisible()
  // Not the older version under the same id.
  await page.reload()
  await expect(page.getByTestId('preset')).toHaveText('normal')
  await expect(page.locator('option', { hasText: /đã sửa|Bản mới/ })).toHaveCount(0)
})

test('dữ liệu: trùng ID bị chặn, HTML trong tên chỉ là chữ', async ({ page, context }) => {
  await open(page, context, 'normal')
  await rule(page, 'users: 2 dòng').locator('summary').click()
  const data = page.getByLabel('Danh sách users (JSON)')
  const name = '<img src=x onerror="window.hacked=1"><b>đậm</b>'
  const user = { id: 42, name, role: 'member', email: 'a@test.example', active: true, avatar: null }
  const joinedAt = '2025-01-01T00:00:00.000Z'
  const users = [7, 42].map((id) => ({ ...user, joinedAt, id }))

  await data.fill(JSON.stringify([users[1], users[1]]))
  await expect(data).toHaveAccessibleDescription(/\[1\]\.id: ID 42 bị trùng/)
  await expect(apply(page)).toBeDisabled()

  await data.fill(JSON.stringify(users))
  await page.getByLabel('Tên kịch bản').fill(name)
  await apply(page).click()
  await expect(page.getByRole('link', { name })).toHaveCount(2)
  await expect(page.locator('option:checked', { hasText: name })).toHaveCount(1)
  await page.getByRole('button', { name: 'Thu gọn' }).click()
  await expect(page.getByRole('button', { name: 'MOCK ĐANG BẬT' })).toContainText(name)
  await expect(page.locator('main img')).toHaveCount(0)
  expect(await page.evaluate(() => 'hacked' in window)).toBe(false)
})

test('tạo 50 người: đúng 10 không avatar và 3 tên dài, cùng seed ra cùng kết quả', async ({
  page,
  context,
}) => {
  const outside: string[] = []
  page.on('request', (request) => {
    if (!request.url().startsWith(ON) && !request.url().startsWith('data:')) {
      outside.push(request.url())
    }
  })
  await open(page, context, 'normal')
  await rule(page, 'users: 2 dòng').locator('summary').click()
  const data = page.getByLabel('Danh sách users (JSON)')
  const generate = page.getByRole('button', { name: 'Tạo và thay dữ liệu' })
  const result = page.getByText(/^Đã tạo 50 người/)

  await page.getByLabel('Không có avatar').fill('51')
  await expect(page.getByLabel('Không có avatar')).toHaveAccessibleDescription(/từ 0 đến 50/)
  await expect(generate).toBeDisabled()
  await page.getByLabel('Không có avatar').fill('10')

  const values: string[] = []
  for (const seed of ['7', '8', '7']) {
    await page.getByLabel('Seed').fill(seed)
    const before = await data.inputValue()
    await generate.click()
    await expect.poll(() => data.inputValue()).not.toBe(before)
    values.push(await data.inputValue())
  }
  await expect(result).toContainText('Không có avatar: 10. Tên dài: ID 3, 11, 29.')
  expect(values[2]).toBe(values[0])
  const users = JSON.parse(values[0] ?? '') as { name: string; avatar: string | null }[]
  expect(users.filter(({ avatar }) => avatar === null)).toHaveLength(10)
  expect(users.filter(({ name }) => name.length >= 40)).toHaveLength(3)

  // ID 42 exists, so the rules that delete it are still valid.
  await apply(page).click()
  await expect(page.getByTestId('total')).toHaveText('50 thành viên')
  await expect(page.locator('main img.avatar')).toHaveCount(9)
  await page.reload()
  await expect(page.getByTestId('total')).toHaveText('50 thành viên')

  // With fewer people it does not, and that is said at the rule.
  await page.getByRole('button', { name: 'Sửa', exact: true }).click()
  await rule(page, 'users: 50 dòng').locator('summary').click()
  await page.getByLabel('Số người').fill('10')
  await generate.click()
  await expect(rule(page, 'users.delete id=42').locator('summary')).toContainText('Có lỗi')
  await expect(apply(page)).toBeDisabled()
  expect(outside).toEqual([])
})

test('kịch bản thứ sáu: 50 người, mở được trang của người có tên dài', async ({ page }) => {
  await page.goto(`${ON}/users`)
  await page.getByRole('button', { name: 'MOCK ĐANG BẬT' }).click()
  await page.getByLabel('Kịch bản').selectOption('Tên tiếng Nhật dài')
  await expect(page.getByTestId('total')).toHaveText('50 thành viên')
  await page.getByRole('row').nth(3).getByRole('link').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/.{40,}/)
})

test('hai lần xóa cùng lúc dùng hai lượt riêng', async ({ page, context }) => {
  await open(page, context, 'delete-retry')
  await apply(page).click()
  await expect(page.getByTestId('preset')).toHaveText('delete-retry-edited')
  const statuses = await page.evaluate(() =>
    Promise.all(
      [1, 2].map(() => fetch('/api/users/42', { method: 'DELETE' }).then(({ status }) => status)),
    ),
  )
  expect(statuses.sort()).toEqual([204, 500])
})

for (const [width, height] of [
  [360, 640],
  [360, 400],
] as const) {
  test(`màn hình ${width}x${height}: sửa được, không tràn ngang`, async ({ page, context }) => {
    await page.setViewportSize({ width, height })
    await open(page, context, 'delete-retry')
    await rule(page, 'users.delete').locator('summary').click()
    await rule(page, 'users: 2 dòng').locator('summary').click()
    const seed = page.getByLabel('Seed')
    await seed.focus()
    await expect(seed).toBeInViewport({ ratio: 1 })
    await expect(apply(page)).toBeInViewport({ ratio: 1 })
    const overflow = await editor(page).evaluate((element) => {
      const body = element.parentElement
      return body && body.scrollWidth - body.clientWidth
    })
    expect(overflow).toBe(0)
  })
}

test('Claude thấy bản nháp, đề xuất tới lúc đang sửa thì không mất phần đã nhập', async ({
  page,
  context,
}) => {
  const client = await connectClient(EDITOR)
  try {
    await open(page, context, 'normal')
    await page.getByLabel('Tên kịch bản').fill('Bản của QC')
    await apply(page).click()
    await pair(page, await readPairingCode(EDITOR))
    await expect(page.getByTestId('connection')).toHaveText('Đã ghép với Claude')
    const { presets } = await callTool(client, 'list_endpoints')
    expect(presets.at(-1)).toEqual({ id: 'normal-edited', name: 'Bản của QC' })

    await page.getByRole('button', { name: 'Sửa', exact: true }).click()
    await page.getByLabel('Tên kịch bản').fill('Đang gõ dở')
    await page.getByRole('button', { name: 'Thu gọn' }).click()
    await page.getByLabel('Tìm theo tên').fill('lan')
    await callTool(client, 'apply_scenario', { preset: 'empty' })
    await expect(page.getByRole('button', { name: 'Xác nhận' })).toBeInViewport()
    await expect(page.getByLabel('Tìm theo tên')).toBeFocused()
    await page.getByRole('button', { name: 'Xác nhận' }).click()
    await expect(page.getByTestId('total')).toHaveText('0 thành viên')
    await expect(page.getByLabel('Tên kịch bản')).toHaveValue('Đang gõ dở')
  } finally {
    await client.close()
  }
})
