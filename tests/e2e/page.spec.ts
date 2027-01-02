import { expect, type Page } from '@playwright/test'
import { expectRunning, openLog, openTab, running, startWithPanelOpen } from './helpers.ts'
import { test } from './servers.ts'

test.describe.configure({ mode: 'parallel' })

const total = (page: Page) => page.getByTestId('total')
const forPage = (page: Page) => page.getByRole('group', { name: 'Cho màn hình này' })
const situation = (page: Page, api: string, name: string) =>
  forPage(page).getByRole('group', { name: api }).getByRole('button', { name })
const apis = (page: Page) => forPage(page).locator('h3').filter({ visible: true })
const others = (page: Page) => page.locator('summary', { hasText: 'Kịch bản cho màn hình khác' })
const heading = (page: Page) => page.getByRole('heading', { name: 'Thành viên', exact: true })
const link = (page: Page, name: string) => page.getByRole('link', { name })

async function openUsers(page: Page, url: string) {
  await startWithPanelOpen(page.context())
  await page.goto(`${url}/users`)
  await expect(total(page)).toHaveText('2 thành viên')
}

test('mỗi trang có gợi ý riêng, kịch bản của trang khác thì gập lại', async ({ page, pilot }) => {
  await openUsers(page, pilot.onUrl)
  await expect(forPage(page).locator('code').first()).toHaveText('/users')
  await expect(apis(page)).toHaveText(['Danh sách thành viên'])
  // Also right after loading, when the panel does not know the APIs of the page yet.
  await expect(forPage(page).getByRole('heading').first()).toBeInViewport({ ratio: 1 })
  await expect(others(page)).toHaveCount(0)
  await forPage(page).getByText('Thêm, sửa, xóa có thể có ở đây').click()
  await expect(apis(page)).toHaveText([
    'Danh sách thành viên',
    'Thêm thành viên',
    'Sửa thành viên',
    'Xóa thành viên',
  ])

  await link(page, 'Tổng quan').click()
  await expect(apis(page)).toHaveText([
    'Số thành viên',
    'Số người theo vai trò',
    'Hoạt động gần đây',
  ])
  // Nothing can be deleted here.
  await expect(others(page)).toHaveText('Kịch bản cho màn hình khác (2)')
  await expect(page.locator('[data-scenario="delete-retry"]')).toBeHidden()
  await others(page).click()
  // Once it runs it moves up to the others, and the keyboard follows it.
  await page.locator('[data-scenario="delete-retry"]').press('Enter')
  await expectRunning(page, 'delete-retry')
  await expect(running(page)).toBeFocused()
  await expect(others(page)).toHaveText('Kịch bản cho màn hình khác (1)')

  // Shown again without a request, and still known.
  await link(page, 'Thành viên').click()
  await expect(apis(page).first()).toHaveText('Danh sách thành viên')
  await link(page, 'Lan Hương').click()
  await expect(forPage(page).locator('code').first()).toHaveText('/users/:id')
  await expect(apis(page).first()).toHaveText('Chi tiết thành viên')
  await page.goBack()
  await expect(forPage(page).locator('code').first()).toHaveText('/users')
  await expect(apis(page).first()).toHaveText('Danh sách thành viên')

  await link(page, 'Minh Anh').click()
  await situation(page, 'Chi tiết thành viên', 'Không tìm thấy').click()
  await expect(page.getByText('HTTP 404')).toBeVisible()
  // One row is not a list.
  await expect(situation(page, 'Chi tiết thành viên', 'Rỗng')).toHaveCount(0)
})

test('chỉ một lần gọi bị lỗi: chọn theo query mà app đã gửi, các lần khác vẫn chạy', async ({
  page,
  pilot,
}) => {
  await openUsers(page, pilot.onUrl)
  const list = forPage(page).getByRole('group', { name: 'Danh sách thành viên' })
  const only = list.getByRole('combobox')
  // The app sent nothing behind the ? yet.
  await expect(only).toHaveCount(0)
  const search = page.getByLabel('Tìm theo tên')
  await search.fill('lan')
  await expect(total(page)).toHaveText('1 thành viên')
  await expect(only.locator('option')).toHaveText(['Mọi lần gọi', 'Chỉ q=lan', 'Chỉ q bất kỳ'])

  await only.selectOption('Chỉ q=lan')
  const missing = list.getByRole('button', { name: 'Không có quyền' })
  await missing.click()
  await expect(missing).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('(403)')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Đang thử, chưa lưu' })).toContainText(
    'Danh sách thành viên, q=lan (Bình thường)',
  )
  await search.fill('')
  await expect(total(page)).toHaveText('2 thành viên')
  await search.fill('minh')
  await expect(total(page)).toHaveText('1 thành viên')

  await only.selectOption('Chỉ q bất kỳ')
  await expect(missing).toHaveAttribute('aria-pressed', 'false')
  await list.getByRole('button', { name: 'Rỗng' }).click()
  await expect(total(page)).toHaveText('0 thành viên')
  await search.fill('')
  await expect(total(page)).toHaveText('2 thành viên')

  // The editor shows it as in an address, and it can be changed there.
  await page.getByRole('button', { name: 'Sửa', exact: true }).last().click()
  const rule = page.locator('details:has(> summary:has-text("users.list"))').last()
  await expect(rule.locator('summary').first()).toContainText('users.list ?q=*')
  await rule.locator('summary').first().click()
  await rule.getByText('Nâng cao').click()
  const query = rule.getByLabel('Chỉ khi query có')
  await query.fill('role')
  await expect(rule.getByText('Ghi tên và giá trị, ví dụ page=2.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Áp dụng' })).toBeDisabled()
  await query.fill('role=admin')
  await page.getByRole('button', { name: 'Áp dụng' }).click()
  await page.getByLabel('Vai trò').selectOption('member')
  await expect(total(page)).toHaveText('1 thành viên')
  await page.getByLabel('Vai trò').selectOption('admin')
  await expect(total(page)).toHaveText('0 thành viên')
})

test('chỉ một dòng bị lỗi: dòng vừa mở chọn được cho mọi API của nó', async ({ page, pilot }) => {
  // Wide enough for the panel to cover nothing.
  await page.setViewportSize({ width: 1800, height: 900 })
  await openUsers(page, pilot.onUrl)
  await link(page, 'Minh Anh').click()
  const detail = forPage(page).getByRole('group', { name: 'Chi tiết thành viên' })
  const only = detail.getByRole('combobox')
  await expect(only.locator('option')).toHaveText(['Mọi lần gọi', 'Chỉ id=7'])
  await only.selectOption('Chỉ id=7')
  await detail.getByRole('button', { name: 'Không tìm thấy' }).click()
  await expect(page.getByText('HTTP 404')).toBeVisible()
  await page.goBack()
  await link(page, 'Lan Hương').click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Lan Hương')

  // Nobody has deleted anything yet, and still these rows can be chosen.
  await forPage(page).getByText('Thêm, sửa, xóa có thể có ở đây').click()
  const remove = forPage(page).getByRole('group', { name: 'Xóa thành viên' })
  await expect(remove.locator('option')).toHaveText(['Mọi lần gọi', 'Chỉ id=7', 'Chỉ id=42'])
  await remove.getByRole('combobox').selectOption('Chỉ id=42')
  await remove.getByRole('button', { name: 'Không có quyền' }).click()
  await expectRunning(page, 'normal-only-id-42-users-delete-forbidden')
  await link(page, 'Thành viên').click()
  await page.getByRole('button', { name: 'Xóa Lan Hương', exact: true }).click()
  await expect(page.getByText('(403)')).toBeVisible()
  await page.getByRole('button', { name: 'Xóa Minh Anh', exact: true }).click()
  await expect(total(page)).toHaveText('1 thành viên')
})

test('thử một tình huống: thấy lỗi dù app tự gọi lại, không lưu, bấm lần nữa thì về cũ', async ({
  page,
  pilot,
}) => {
  // Other tests with this server turn the mock off.
  await fetch(`${pilot.onUrl}/__test/reset`, { method: 'POST' })
  await openUsers(page, pilot.onUrl)
  const retry = situation(page, 'Danh sách thành viên', 'Lỗi rồi được')
  await retry.click()
  await expect(page.getByText('HTTP 500')).toBeVisible()
  await expect(retry).toHaveAttribute('aria-pressed', 'true')
  await expectRunning(page, 'normal-users-list-retry')
  // Neither the panel nor coming back from another window counts as trying again.
  const log = await openLog(page)
  await expect(log.locator('.tag')).toHaveText(['500', '500', '500'])
  await page.keyboard.press('Meta')
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
  await expect(log.locator('.tag')).toHaveText(Array(6).fill('500'))
  await expect(page.getByText('HTTP 500')).toBeVisible()
  await page.getByRole('button', { name: 'Tải lại' }).click()
  await expect(total(page)).toHaveText('2 thành viên')
  await expect(log.locator('.tag')).toHaveText(['200', ...Array(6).fill('500')])
  await openTab(page, 'Kịch bản')

  // Only the list is empty. The rows are still there for other screens.
  await situation(page, 'Danh sách thành viên', 'Rỗng').click()
  await expect(total(page)).toHaveText('0 thành viên')
  await page.reload()
  await expect(total(page)).toHaveText('0 thành viên')
  await expect(page.getByRole('group', { name: 'Đang thử, chưa lưu' })).toContainText(
    'Danh sách rỗng: Danh sách thành viên',
  )
  await expect(page.getByText('sẽ mất khi đóng tab')).toHaveCount(0)

  await situation(page, 'Danh sách thành viên', 'Rỗng').click()
  await expect(total(page)).toHaveText('2 thành viên')
  await expectRunning(page, 'normal')
  await expect(page.locator('[data-scenario^="normal-"]')).toHaveCount(0)
  expect(await (await fetch(`${pilot.onUrl}/__test/counter`)).json()).toEqual({ apiRequests: 0 })
})

test('lưu cái đang thử thì nó vào danh sách, tải lại vẫn chạy', async ({ page, pilot }) => {
  await openUsers(page, pilot.onUrl)
  await situation(page, 'Danh sách thành viên', 'Rỗng').click()
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  const saved = page.getByRole('group', { name: 'Đã lưu trên trình duyệt này' })
  await expect(saved.locator('[data-scenario]')).toHaveCount(1)
  await expect(page.getByRole('group', { name: 'Đang thử, chưa lưu' })).toHaveCount(0)
  await expect(running(page)).toBeFocused()
  await page.reload()
  await expect(total(page)).toHaveText('0 thành viên')
  await expect(page.getByRole('group', { name: 'Đang thử, chưa lưu' })).toHaveCount(0)
  // The same situation is the saved one now.
  await expect(situation(page, 'Danh sách thành viên', 'Rỗng')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

test('router tải dữ liệu rồi mới đổi địa chỉ: API thuộc về trang mới', async ({ page, pilot }) => {
  await openUsers(page, pilot.onUrl)
  await heading(page).click()
  await page.evaluate(async () => {
    await (await fetch('/api/activities')).json()
    history.pushState(null, '', '/reports/0b9f7c1e-5a55-4c0b-9d1f-0d8f7f0a3f11')
  })
  // Firefox and Safari may only notice the new address at the next thing that happens.
  await heading(page).click()
  await expect(forPage(page).locator('code').first()).toHaveText('/reports/:id')
  await expect(apis(page)).toHaveText(['Hoạt động gần đây'])
  await page.goBack()
  await expect(apis(page)).toHaveText(['Danh sách thành viên'])
})

test('API chưa khai báo: panel nêu rõ và có sẵn đoạn cho dev', async ({ page, pilot }) => {
  await openUsers(page, pilot.onUrl)
  const note = forPage(page).locator('.note')
  await expect(note).toHaveCount(0)
  await page.evaluate(async () => {
    for (const id of [7, 42]) await (await fetch(`/api/teams/${id}?q=Lan`)).json()
  })
  await expect(note).toContainText('1 API của màn hình này chưa khai báo')
  await note.getByText('Dev muốn khai báo trong code').click()
  await expect(note.locator('pre')).toContainText(
    "'teams.detail': { method: 'GET', path: '/api/teams/:id', label: '' },",
  )
  // Neither the address nor what was searched for gets into what is shared.
  await expect(await openLog(page)).not.toContainText(/teams|Lan/)
})
