import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test'
import {
  callTool,
  connectClient,
  expectRunning,
  openLog,
  openTab,
  pair,
  readPairingCode,
  running,
  runScenario,
  showJson,
  startWithPanelOpen,
} from './helpers.ts'
import { EDITOR } from './targets.ts'

const { onUrl: ON } = EDITOR
// Every test has its own browser context, and only one of them uses the bridge.
test.describe.configure({ mode: 'parallel' })

const editor = (page: Page) => page.getByRole('region', { name: 'Sửa kịch bản' })
const apply = (page: Page) => page.getByRole('button', { name: 'Áp dụng' })
const rule = (page: Page, summary: string) =>
  editor(page)
    .locator('details')
    .filter({ has: page.locator('> summary', { hasText: summary }) })
/** Opens or closes an API, a list, or something folded inside them. */
const fold = (within: Locator, title?: string) =>
  title === undefined
    ? within.locator('> summary')
    : within.locator('summary').filter({ hasText: title })
const turn = (page: Page, summary: string, number: number) =>
  rule(page, summary).getByRole('group', { name: `Lượt ${number}` })
const PEOPLE = 'Tạo người dùng giả'

async function open(page: Page, context: BrowserContext, preset: string) {
  await startWithPanelOpen(context)
  // On the left it does not cover the delete buttons.
  await context.addInitScript(() => sessionStorage.setItem('playground:side', 'left'))
  await page.goto(`${ON}/users`)
  await runScenario(page, preset)
  await expectRunning(page, preset)
  await page.getByRole('button', { name: 'Sửa', exact: true }).click()
  await expect(page.getByLabel('Tên kịch bản')).toBeFocused()
}

test('thêm lượt lỗi, đổi thứ tự, áp dụng, tải lại vẫn còn bản nháp', async ({ page, context }) => {
  await open(page, context, 'normal')
  await fold(rule(page, 'users.delete')).click()
  await rule(page, 'users.delete').getByRole('button', { name: 'Thêm lượt' }).click()
  const added = turn(page, 'users.delete', 2)
  await expect(added.getByRole('button', { name: 'Thành công' })).toBeFocused()
  await expect(added.getByLabel('Status')).toBeHidden()
  await fold(added, 'Chi tiết: 500').click()
  await added.getByLabel('Status').fill('409')
  await added.getByLabel('Nội dung').selectOption('JSON tự nhập')
  await added.getByLabel('JSON trả về').fill('{ "code": "CONFLICT" }')
  // The button that was pressed is disabled at the top, so focus goes to its neighbour.
  await added.getByRole('button', { name: 'Đưa lượt 2 lên trước' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Đưa lượt 1 xuống sau' })).toBeFocused()
  await expect(rule(page, 'users.delete: 409 → 204 sau 100 ms')).toHaveCount(1)

  // Nothing has changed for the app yet.
  await expect(page.getByTestId('total')).toHaveText('2 thành viên')
  await apply(page).click()
  await expectRunning(page, 'normal-edited')
  await expect(page.getByRole('button', { name: 'Sửa', exact: true })).toBeFocused()

  const remove = async () => {
    await page.getByRole('button', { name: 'Xóa Lan Hương', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText('HTTP 409')
    await expect(page.getByTestId('total')).toHaveText('2 thành viên')
    await page.getByRole('button', { name: 'Thử lại', exact: true }).click()
    await expect(page.getByTestId('total')).toHaveText('1 thành viên')
  }
  await remove()
  await page.reload()
  await expectRunning(page, 'normal-edited')
  await expect(page.getByTestId('total')).toHaveText('2 thành viên')
  await remove()

  // The original is still there, unchanged.
  await runScenario(page, 'normal')
  await page.getByRole('button', { name: 'Xóa Lan Hương', exact: true }).click()
  await expect(page.getByTestId('total')).toHaveText('1 thành viên')
})

test('giữ một lượt tới khi bấm: app tự gọi lại vẫn thấy lỗi', async ({ page, context }) => {
  await context.addInitScript(() =>
    sessionStorage.setItem('pilot:lab', JSON.stringify({ retryDelete: true })),
  )
  await open(page, context, 'delete-retry')
  await fold(rule(page, 'users.delete')).click()
  const hold = (number: number) =>
    turn(page, 'users.delete', number).getByRole('button', { name: 'Giữ tới khi thử lại' })
  // Nothing comes after the last one.
  await expect(hold(2)).toHaveCount(0)
  await hold(1).click()
  await expect(hold(1)).toHaveAttribute('aria-pressed', 'true')
  await expect(rule(page, 'tới khi thử lại → 204')).toHaveCount(1)
  await apply(page).click()
  await expectRunning(page, 'delete-retry-edited')

  await page.getByRole('button', { name: 'Xóa Lan Hương', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('HTTP 500')
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click()
  await expect(page.getByTestId('total')).toHaveText('1 thành viên')
  const log = await openLog(page)
  await expect(log.getByRole('row', { name: 'users.delete 2 500' })).toBeVisible()
  await expect(log.getByRole('row', { name: 'users.delete 3 204' })).toBeVisible()
})

test('báo lỗi tại ô, không áp dụng được, kịch bản đang chạy giữ nguyên', async ({
  page,
  context,
}) => {
  await open(page, context, 'delete-retry')
  await fold(rule(page, 'users.delete')).click()
  const first = turn(page, 'users.delete', 1)
  const status = first.getByLabel('Status')
  await fold(first, 'Chi tiết').click()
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
  await expect(fold(first, 'Chi tiết')).toContainText('Có lỗi')
  await fold(rule(page, 'users.delete')).click()
  await expect(fold(rule(page, 'users.delete'))).toContainText('Có lỗi')
  await page.getByRole('button', { name: 'Thu gọn' }).click()
  await page.getByRole('button', { name: 'Dữ liệu giả' }).click()
  await page.getByRole('button', { name: 'Tới lỗi đầu tiên' }).click()
  await expect(status).toBeFocused()
  await expect(status).toHaveValue('99')

  // The scenario that runs meanwhile still answers with its own turns.
  await page.getByRole('button', { name: 'Xóa Lan Hương', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('HTTP 500')

  // Asks first. Going on, or changing something else, takes the question away.
  const drop = page.getByRole('button', { name: 'Bỏ thay đổi' })
  const dropAll = page.getByRole('button', { name: 'Bỏ hết' })
  await drop.click()
  await expect(page.getByRole('button', { name: 'Sửa tiếp' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(drop).toBeFocused()
  await expect(status).toHaveValue('99')
  await drop.click()
  await status.fill('98')
  await expect(dropAll).toHaveCount(0)
  await drop.click()
  await dropAll.click()
  await expectRunning(page, 'delete-retry')

  // Nothing was changed, so there is nothing to ask.
  await page.getByRole('button', { name: 'Sửa', exact: true }).click()
  await drop.click()
  await expect(editor(page)).toHaveCount(0)
  await expect((await openLog(page)).getByRole('row', { name: 'users.delete 1 500' })).toBeVisible()
})

test('tab không nhớ nổi kịch bản lớn thì báo trước, thư viện vẫn còn', async ({
  page,
  context,
}) => {
  await open(page, context, 'normal')
  await page.evaluate(() => {
    const { setItem } = Storage.prototype
    Storage.prototype.setItem = function (key, value) {
      if (key === 'playground:running') throw new DOMException('full', 'QuotaExceededError')
      setItem.call(this, key, value)
    }
  })
  await apply(page).click()
  await expectRunning(page, 'normal-edited')
  await expect(page.getByText('Kịch bản quá lớn để tab nhớ')).toBeVisible()
  await page.reload()
  await expectRunning(page, 'normal')
  await expect(page.locator('[data-scenario]', { hasText: '(đã sửa)' })).toHaveCount(1)
})

test('làm gì để thấy: hiện khi chọn kịch bản, sửa được, bản mới thì để trống', async ({
  page,
  context,
}) => {
  await open(page, context, 'delete-forbidden')
  const hint = page.getByLabel('Làm gì để thấy')
  await expect(hint).toHaveValue('Mở trang Thành viên, bấm Xóa ở một dòng bất kỳ.')
  await hint.fill('x'.repeat(301))
  await expect(page.getByText('Phải dài tối đa 300 ký tự.')).toBeVisible()
  await expect(apply(page)).toBeDisabled()
  await hint.fill('Bấm Xóa ở dòng <b>Lan Hương</b>\nXem thông báo')
  await apply(page).click()
  await expectRunning(page, 'delete-forbidden-edited')
  const shown = page.getByText('Làm gì để thấy:').locator('..')
  await expect(shown).toHaveText('Làm gì để thấy: Bấm Xóa ở dòng <b>Lan Hương</b> Xem thông báo')
  await page.reload()
  await expect(shown).toContainText('Xem thông báo')

  // Only of the scenario that runs, and nothing when any screen shows it.
  await runScenario(page, 'delete-forbidden')
  await expect(shown).toHaveText('Làm gì để thấy: Mở trang Thành viên, bấm Xóa ở một dòng bất kỳ.')
  await runScenario(page, 'normal')
  await expect(shown).toHaveCount(0)

  // What was written there is about the scenario it starts from.
  await runScenario(page, 'delete-forbidden')
  await page.getByRole('button', { name: 'Tạo kịch bản' }).click()
  await page.getByRole('button', { name: 'Tự soạn' }).click()
  await expect(hint).toHaveValue('')
})

test('dữ liệu: trùng ID bị chặn, HTML trong tên chỉ là chữ', async ({ page, context }) => {
  await open(page, context, 'normal')
  await fold(rule(page, 'users: 2 dòng')).click()
  const data = await showJson(page)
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
  await expect(running(page)).toContainText(name)
  await page.getByRole('button', { name: 'Thu gọn' }).click()
  await expect(page.getByRole('button', { name: 'Dữ liệu giả' })).toContainText(name)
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
  await open(page, context, 'delete-retry')
  await fold(rule(page, 'users: 2 dòng')).click()
  const data = await showJson(page)
  const generate = page.getByRole('button', { name: 'Tạo và thay dữ liệu' })
  const result = page.getByText(/^Đã tạo 50 người/)

  await fold(editor(page), PEOPLE).click()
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
  await fold(rule(page, 'users: 50 dòng')).click()
  await fold(editor(page), PEOPLE).click()
  await page.getByLabel('Số người').fill('10')
  await generate.click()
  await expect(fold(rule(page, 'users.delete id=42'))).toContainText('Có lỗi')
  await expect(apply(page)).toBeDisabled()
  expect(outside).toEqual([])
})

test('kịch bản thứ sáu: 50 người, mở được trang của người có tên dài', async ({ page }) => {
  await page.goto(`${ON}/users`)
  await page.getByRole('button', { name: 'Dữ liệu giả' }).click()
  await runScenario(page, 'Tên tiếng Nhật dài')
  await expect(page.getByTestId('total')).toHaveText('50 thành viên')
  await page.getByRole('row').nth(3).getByRole('link').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/.{40,}/)
})

test('hai lần xóa cùng lúc dùng hai lượt riêng', async ({ page, context }) => {
  await open(page, context, 'delete-retry')
  await apply(page).click()
  await expectRunning(page, 'delete-retry-edited')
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
    await fold(rule(page, 'users.delete')).click()
    await fold(rule(page, 'users: 2 dòng')).click()
    await fold(turn(page, 'users.delete', 1), 'Chi tiết').click()
    await fold(rule(page, 'users.delete'), 'Nâng cao').click()
    await fold(editor(page), PEOPLE).click()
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

    await openTab(page, 'Kịch bản')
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

test('sửa dữ liệu ngay trong bảng, không cần viết JSON', async ({ page, context }) => {
  await open(page, context, 'delete-retry')
  await fold(rule(page, 'users: 2 dòng')).click()
  const table = page.getByRole('table', { name: 'Bảng users' })
  await table.getByLabel('name, dòng 1').fill('Tên mới')
  await table.getByLabel('active, dòng 1').uncheck()

  // A cleared number stays a number, and the wrong cell is pointed out meanwhile.
  const id = table.getByLabel('id, dòng 2')
  await id.fill('')
  await expect(id).toHaveAttribute('aria-invalid', 'true')
  await expect(apply(page)).toBeDisabled()
  await id.fill('42')
  await expect(apply(page)).toBeEnabled()

  await page.getByRole('button', { name: 'Thêm dòng' }).click()
  await expect(table.getByLabel('id, dòng 3')).toHaveValue('43')
  await table.getByLabel('name, dòng 3').fill('Người thứ ba')
  const rows = JSON.parse(await (await showJson(page)).inputValue())
  expect(rows.map((row: { id: unknown; name: unknown }) => [row.id, row.name])).toEqual([
    [7, 'Tên mới'],
    [42, 'Lan Hương'],
    [43, 'Người thứ ba'],
  ])
  expect(rows[0].active).toBe(false)

  // Text that is broken can only be repaired as text.
  const json = page.getByLabel('Danh sách users (JSON)')
  await json.fill(`${JSON.stringify(rows)}]`)
  await expect(page.getByRole('button', { name: 'Bảng', exact: true })).toBeDisabled()
  await json.fill(JSON.stringify(rows))
  await page.getByRole('button', { name: 'Bảng', exact: true }).click()
  await table.getByRole('button', { name: 'Xóa dòng 2' }).click()
  await expect(page.getByRole('button', { name: 'Thêm dòng' })).toBeFocused()
  // A rule deletes ID 42, so that rule is wrong now.
  await fold(rule(page, 'users.delete id=42')).click()
  await fold(rule(page, 'users.delete id=42'), 'Nâng cao').click()
  await page.getByRole('button', { name: 'Bỏ API users.delete id=42' }).click()
  await apply(page).click()
  await expect(page.getByTestId('total')).toHaveText('2 thành viên')
  await expect(page.getByRole('link', { name: 'Người thứ ba' })).toBeVisible()
})

test('tự soạn API thêm và sửa: bấm Thành công là dữ liệu đổi theo', async ({ page, context }) => {
  // Wide enough for the panel to cover nothing.
  await page.setViewportSize({ width: 1800, height: 900 })
  await open(page, context, 'delete-retry')
  for (const [name, label, list] of [
    ['Thêm thành viên (users.create) – POST', 'users.create', 'Thêm dòng mới vào'],
    ['Sửa thành viên (users.update) – PATCH', 'users.update', 'Sửa dòng có id này trong'],
  ] as const) {
    await page.getByRole('button', { name: 'Thêm API' }).click()
    await editor(page).getByLabel('API', { exact: true }).last().selectOption(name)
    const only = turn(page, label, 1)
    await fold(only, 'Chi tiết').click()
    await expect(only.getByLabel(list)).toHaveValue('')
    await only.getByRole('button', { name: 'Thành công' }).click()
    await expect(only.getByLabel(list)).toHaveValue('users')
    await expect(only.getByLabel('Nội dung').locator('option:checked')).toHaveText('Dòng vừa lưu')
  }
  // A failure cannot change the rows, and the field that asks for it says so.
  const update = turn(page, 'users.update', 1)
  await update.getByLabel('Status').fill('500')
  await expect(update.getByLabel('Sửa dòng có id này trong')).toHaveAccessibleDescription(
    /Chỉ dùng được với phản hồi thành công/,
  )
  await update.getByRole('button', { name: 'Lỗi 500' }).click()
  await expect(update.getByLabel('Sửa dòng có id này trong')).toHaveValue('')
  await update.getByRole('button', { name: 'Thành công' }).click()
  await apply(page).click()

  await page.getByRole('button', { name: 'Thêm thành viên' }).click()
  const form = page.getByRole('form', { name: 'Thêm thành viên' })
  await form.getByLabel('Tên').fill('Thu Hà')
  await form.getByLabel('Email').fill('ha@test.example')
  await form.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByTestId('total')).toHaveText('3 thành viên')
  await page.getByRole('link', { name: 'Thu Hà' }).click()
  await page.getByRole('main').getByRole('button', { name: 'Sửa' }).click()
  await page.getByRole('form').getByLabel('Tên').fill('Thu Hà Mới')
  await page.getByRole('form').getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Thu Hà Mới/)
})

test('mở một API chỉ thấy nút chọn nhanh, phần còn lại mở khi cần', async ({ page, context }) => {
  await open(page, context, 'delete-retry')
  const remove = rule(page, 'users.delete')
  await fold(remove).click()
  await expect(turn(page, 'users.delete', 2).getByRole('button', { name: 'Lỗi 500' })).toBeVisible()
  await expect(remove.locator('input, select, textarea').filter({ visible: true })).toHaveCount(0)
  await fold(remove, 'Nâng cao').click()
  await expect(remove.getByLabel('Chỉ khi id là')).toHaveValue('42')

  // Limiting it to someone who is not in the list is wrong in a part that is folded.
  await remove.getByLabel('Chỉ khi id là').fill('99')
  await fold(remove).click()
  await page.getByRole('button', { name: 'Tới lỗi đầu tiên' }).click()
  const wrong = turn(page, 'users.delete', 2).getByLabel('Xóa dòng có id này khỏi')
  await expect(wrong).toBeFocused()
  await expect(wrong).toHaveAttribute('aria-invalid', 'true')
  await fold(remove, 'Nâng cao').click()
  await fold(remove, 'Nâng cao').click()
  await remove.getByLabel('Chỉ khi id là').fill('42')

  const more = remove.getByRole('button', { name: 'Thêm lượt' })
  await more.click()
  await remove.getByRole('button', { name: 'Bỏ lượt 3' }).click()
  await expect(turn(page, 'users.delete', 3)).toHaveCount(0)
  await expect(more).toBeFocused()

  // The first API is in the scenario already, and a second rule for it would be wrong.
  await page.getByRole('button', { name: 'Thêm API' }).click()
  const added = rule(page, 'users.create')
  await expect(added.getByLabel('API', { exact: true })).toBeFocused()
  await expect(apply(page)).toBeEnabled()
  await added.getByRole('button', { name: 'Bỏ API users.create' }).click()
  await expect(added).toHaveCount(0)
})

test('chọn nhanh phản hồi lỗi và chậm trong một lần bấm', async ({ page, context }) => {
  await open(page, context, 'normal')
  await fold(rule(page, 'users.list')).click()
  const first = turn(page, 'users.list', 1)
  await first.getByRole('button', { name: 'Chậm 3 giây' }).click()
  await first.getByRole('button', { name: 'Không có quyền 403' }).click()
  await expect(rule(page, 'users.list: 403 sau 3000 ms')).toHaveCount(1)
  await first.getByRole('button', { name: 'Chậm 3 giây' }).click()
  await first.getByRole('button', { name: 'Thành công' }).click()
  await fold(first, 'Chi tiết: 200').click()
  await expect(first.getByLabel('Nội dung')).toHaveValue('fixture:users')

  // No answer comes, so there is no status and nothing to choose. Typing one brings that back.
  await first.getByRole('button', { name: 'Mất mạng' }).click()
  await expect(rule(page, 'users.list: mất mạng')).toHaveCount(1)
  await expect(first.getByLabel('Status')).toHaveValue('')
  await expect(first.getByLabel('Nội dung')).toHaveCount(0)
  await expect(apply(page)).toBeEnabled()
  await first.getByLabel('Status').fill('409')
  await expect(first.getByLabel('Nội dung')).toHaveValue('none')
  await expect(rule(page, 'users.list: 409')).toHaveCount(1)
  await first.getByRole('button', { name: 'Lỗi 500' }).click()
  await apply(page).click()
  await expect(page.getByRole('alert')).toContainText('HTTP 500')
})
