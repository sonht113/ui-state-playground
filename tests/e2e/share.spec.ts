import { readFile } from 'node:fs/promises'
import { expect, test, type Browser, type Page } from '@playwright/test'
import {
  expectRunning,
  openLog,
  running,
  runScenario,
  showJson,
  startWithPanelOpen,
  unfold,
} from './helpers.ts'
import { EDITOR } from './targets.ts'

// No Claude here: sharing must work without it. The server is the one of the editor tests.
const { onUrl: ON } = EDITOR
const LIBRARY = 'Đã lưu trên trình duyệt này'
const IN_TAB = 'Chưa lưu, chỉ có trong tab này'

// Every test has its own browser contexts.
test.describe.configure({ mode: 'parallel' })

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
/** On the create screen the description is part of the name. */
const option = (page: Page, name: string) => page.getByRole('button', { name })
const group = (page: Page, label: string) =>
  page.getByRole('group', { name: label }).locator('.name')
const total = (page: Page) => page.getByTestId('total')
const more = (page: Page) => button(page, 'Thao tác khác').click()

/** Like another person's computer: nothing is shared with the other contexts. */
async function newPerson(browser: Browser) {
  const context = await browser.newContext()
  await startWithPanelOpen(context)
  // On the left it does not cover the delete buttons.
  await context.addInitScript(() => sessionStorage.setItem('playground:side', 'left'))
  return context
}
async function openUsers(page: Page) {
  await page.goto(`${ON}/users`)
  await expect(total(page)).toBeVisible()
  return page
}
async function choose(page: Page, preset: string) {
  await runScenario(page, preset)
  await expectRunning(page, preset)
}
async function saveEdited(page: Page, name: string) {
  await button(page, 'Sửa').click()
  await page.getByLabel('Tên kịch bản').fill(name)
  await button(page, 'Áp dụng').click()
  await expect(running(page)).toContainText(name)
}
async function download(page: Page) {
  await button(page, 'Chia sẻ').click()
  const waiting = page.waitForEvent('download')
  await button(page, 'Tải file').click()
  const file = await waiting
  const text = await readFile(await file.path(), 'utf8')
  await button(page, 'Đóng').click()
  return { name: file.suggestedFilename(), text }
}
async function pick(page: Page, text: string, name = 'file.json') {
  if (await button(page, 'Nhập file').isVisible()) await button(page, 'Nhập file').click()
  const file = { name, mimeType: 'application/json', buffer: Buffer.from(text) }
  await page.getByLabel('File .json').setInputFiles(file)
}
async function deleteTwice(page: Page) {
  await expect(total(page)).toHaveText('2 thành viên')
  await button(page, 'Xóa Lan Hương').click()
  await expect(page.getByRole('alert')).toContainText('HTTP 500')
  await expect(total(page)).toHaveText('2 thành viên')
  await button(page, 'Thử lại').click()
  await expect(total(page)).toHaveText('1 thành viên')
}

test('QC tải file, dev nhập trên trình duyệt sạch và thấy đúng chuỗi 500 rồi 204', async ({
  browser,
  request,
}) => {
  const [qc, dev] = [await newPerson(browser), await newPerson(browser)]
  const from = await openUsers(await qc.newPage())
  await choose(from, 'delete-retry')
  await saveEdited(from, 'Lỗi khi xóa <b>')
  // The file holds the data from before this.
  await deleteTwice(from)
  const { name, text } = await download(from)
  expect(name).toBe('delete-retry-edited.v1.json')
  expect(Object.keys(JSON.parse(text))).toEqual([
    'version',
    'id',
    'name',
    'hint',
    'fixtures',
    'rules',
  ])

  const to = await openUsers(await dev.newPage())
  await pick(to, text, name)
  const preview = to.getByRole('region', { name: 'Nhập file' })
  await expect(preview).toContainText('Lỗi khi xóa <b>')
  await expect(preview).toContainText('users.delete: bỏ đi')
  await expect(preview).toContainText('Làm gì để thấy: Mở trang Thành viên')
  await button(to, 'Đóng').click()
  // Against a scenario that answers the same request.
  await choose(to, 'japanese-long-names')
  await pick(to, text, name)
  await expect(preview).toContainText('users.delete id=42: 204 sau 100 ms, hết lượt thì chặn thành')
  // Only shown so far.
  await expect(group(to, LIBRARY)).toHaveCount(0)
  await button(to, 'Lưu và chạy').click()
  await expectRunning(to, 'delete-retry-edited')
  for (let round = 0; round < 5; round++) {
    await deleteTwice(to)
    await button(to, 'Chạy lại').click()
  }

  // It is still there in a new tab, and the file that comes out is the one that went in.
  await to.close()
  const again = await openUsers(await dev.newPage())
  await expect(group(again, LIBRARY)).toHaveText(['Lỗi khi xóa <b>'])
  await choose(again, 'delete-retry-edited')
  expect(await download(again)).toEqual({ name, text })
  const counter = await (await request.get(`${ON}/__test/counter`)).json()
  expect(counter.apiRequests).toBe(0)
  await Promise.all([qc.close(), dev.close()])
})

test('file lỗi: nói rõ chỗ sai, kịch bản đang chạy giữ nguyên lượt', async ({ browser }) => {
  const context = await newPerson(browser)
  const page = await openUsers(await context.newPage())
  await choose(page, 'delete-retry')
  const { text } = await download(page)
  await button(page, 'Xóa Lan Hương').click()
  await expect(page.getByRole('alert')).toContainText('HTTP 500')

  const changed = (change: (file: Record<string, unknown> & { rules: object[] }) => void) => {
    const file = JSON.parse(text)
    change(file)
    return JSON.stringify(file)
  }
  const rule = (change: object) =>
    changed((file) => {
      file.rules[0] = { ...file.rules[0], ...change }
    })
  const cases: [string, string][] = [
    ['{ "version": 1', 'File không phải JSON hợp lệ.'],
    ['x'.repeat(5 * 1024 * 1024 + 1), 'File lớn hơn 5 MB.'],
    [
      changed((file) => {
        file.fixtures = { users: [{ id: 42 }, { id: 42 }] }
      }),
      'fixtures.users[1].id: ID 42 bị trùng.',
    ],
    [rule({ endpoint: 'orders.list' }), 'rules[0].endpoint: App chưa đăng ký endpoint'],
    [rule({ endpoint: 'https://example.com/api' }), 'rules[0].endpoint: App chưa đăng ký endpoint'],
    [rule({ url: 'https://example.com' }), 'rules[0].url: Trường này không có trong scenario v1.'],
    [
      rule({ responses: [{ status: 200, fixture: 'teams' }] }),
      'rules[0].responses[0].fixture: Không có fixture "teams".',
    ],
  ]
  const view = page.getByRole('region', { name: 'Nhập file' })
  for (const [content, message] of cases) {
    await pick(page, content)
    await expect(view).toContainText(message)
    await expect(view.getByRole('button', { name: /chạy/i })).toHaveCount(0)
  }
  // A good file clears the errors.
  await pick(page, text)
  await expect(view).toContainText('giống hệt kịch bản đang chạy')
  await expect(view).not.toContainText('không dùng được')
  await button(page, 'Đóng').click()
  await expect(button(page, 'Nhập file')).toBeFocused()

  await expect(group(page, LIBRARY)).toHaveCount(0)
  await button(page, 'Thử lại').click()
  await expect(total(page)).toHaveText('1 thành viên')
  await context.close()
})

test('trùng mã: không tự ghi đè, cho chọn lưu riêng hoặc thay', async ({ browser }) => {
  const context = await newPerson(browser)
  const page = await openUsers(await context.newPage())
  await saveEdited(page, 'Bản cũ')
  const { text } = await download(page)
  const file = JSON.stringify({ ...JSON.parse(text), name: 'Bản mới' })

  await pick(page, file)
  await button(page, 'Lưu thành bản riêng và chạy').click()
  await expectRunning(page, 'normal-edited-imported')
  await expect(group(page, LIBRARY)).toHaveText(['Bản cũ', 'Bản mới (bản nhập)'])

  await pick(page, file)
  await button(page, 'Thay bản đang có và chạy').click()
  await expectRunning(page, 'normal-edited')
  await expect(group(page, LIBRARY)).toHaveText(['Bản mới', 'Bản mới (bản nhập)'])

  // One of the app's own can never be replaced.
  await pick(page, JSON.stringify({ ...JSON.parse(text), id: 'empty' }))
  await expect(button(page, 'Lưu thành bản riêng và chạy')).toBeVisible()
  await expect(button(page, 'Thay bản đang có và chạy')).toHaveCount(0)
  await context.close()
})

test('nhân bản, đổi tên, xóa', async ({ browser }) => {
  const context = await newPerson(browser)
  const page = await openUsers(await context.newPage())
  // The app's own scenarios cannot be deleted.
  const remove = page.getByRole('complementary').getByRole('button', { name: 'Xóa', exact: true })
  await more(page)
  await expect(remove).toHaveCount(0)
  await button(page, 'Nhân bản').click()
  await expectRunning(page, 'normal-copy')
  await expect(running(page)).toBeFocused()

  // Renaming does not start the scenario again.
  await button(page, 'Xóa Lan Hương').click()
  await expect(total(page)).toHaveText('1 thành viên')
  await more(page)
  await button(page, 'Đổi tên').click()
  await expect(page.getByLabel('Tên mới')).toBeFocused()
  await page.getByLabel('Tên mới').fill('Của tôi')
  await page.getByLabel('Tên mới').press('Enter')
  await expect(group(page, LIBRARY)).toHaveText(['Của tôi'])
  await expect(total(page)).toHaveText('1 thành viên')
  await page.reload()
  await expect(running(page)).toContainText('Của tôi')

  await more(page)
  await remove.click()
  await button(page, 'Giữ lại').click()
  await expect(group(page, LIBRARY)).toHaveCount(1)
  await more(page)
  await remove.click()
  await button(page, 'Xóa hẳn').click()
  await expectRunning(page, 'normal')
  await expect(running(page)).toBeFocused()
  await page.reload()
  await expect(total(page)).toHaveText('2 thành viên')
  await expect(group(page, LIBRARY)).toHaveCount(0)
  await context.close()
})

test('thứ gõ vào form của app không nằm trong file chia sẻ', async ({ browser }) => {
  const context = await newPerson(browser)
  const page = await openUsers(await context.newPage())
  await saveEdited(page, 'Có form')
  await button(page, 'Thêm thành viên').click()
  const form = page.getByRole('form')
  await form.getByLabel('Tên').fill('Bí Mật')
  await form.getByLabel('Email').fill('bi-mat@test.example')
  await form.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByRole('row', { name: 'Bí Mật' })).toBeVisible()
  const { text } = await download(page)
  expect(text).toContain('"add"')
  expect(text).not.toMatch(/Bí Mật|bi-mat/)
  expect(await page.evaluate(() => JSON.stringify({ ...sessionStorage }))).not.toMatch(
    /Bí Mật|bi-mat/,
  )
  await page.reload()
  await expect(total(page)).toHaveText('2 thành viên')
  await context.close()
})

test('hai tab dùng chung thư viện nhưng chạy riêng', async ({ browser }) => {
  const context = await newPerson(browser)
  const [a, b] = [await context.newPage(), await context.newPage()]
  await openUsers(a)
  await openUsers(b)
  await choose(a, 'delete-retry')
  await saveEdited(a, 'Chung')
  await expect(group(b, LIBRARY)).toHaveText(['Chung'])
  await choose(b, 'delete-retry-edited')

  // B empties the data. A goes on with its own copy and its own turns.
  await button(a, 'Xóa Lan Hương').click()
  await expect(a.getByRole('alert')).toContainText('HTTP 500')
  await button(b, 'Sửa').click()
  await b.locator('summary', { hasText: 'users.delete' }).click()
  await unfold(b, 'Nâng cao')
  await button(b, 'Bỏ API users.delete id=42').click()
  await b.locator('summary', { hasText: 'users: 2 dòng' }).click()
  await (await showJson(b)).fill('[]')
  await button(b, 'Áp dụng').click()
  await expect(total(b)).toHaveText('0 thành viên')
  await button(a, 'Thử lại').click()
  await expect(total(a)).toHaveText('1 thành viên')
  await a.reload()
  await expect(total(a)).toHaveText('2 thành viên')
  await expect(a.getByRole('complementary')).toHaveCount(1)

  // B deletes it. A keeps what it runs, and says that it is not saved.
  await more(b)
  await b.getByRole('complementary').getByRole('button', { name: 'Xóa', exact: true }).click()
  await button(b, 'Xóa hẳn').click()
  await expect(group(a, IN_TAB)).toHaveText(['Chung'])
  await button(a, 'Thử lưu lại').click()
  await expect(group(b, LIBRARY)).toHaveText(['Chung'])
  await expect(group(a, IN_TAB)).toHaveCount(0)
  await context.close()
})

test('IndexedDB bị khóa: báo chưa lưu, vẫn chạy, tải lại và tải file được', async ({ browser }) => {
  const context = await newPerson(browser)
  await context.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('blocked', 'SecurityError')
    }
  })
  const page = await openUsers(await context.newPage())
  await expect(page.getByText('Trình duyệt không cho lưu')).toBeVisible()
  await choose(page, 'delete-retry')
  await saveEdited(page, 'Tạm')
  await expect(group(page, IN_TAB)).toHaveText(['Tạm'])
  await choose(page, 'empty')
  await page.reload()
  await expect(group(page, IN_TAB)).toHaveText(['Tạm'])
  await choose(page, 'delete-retry-edited')
  await deleteTwice(page)
  await button(page, 'Thử lưu lại').click()
  await expect(group(page, IN_TAB)).toHaveText(['Tạm'])
  expect(JSON.parse((await download(page)).text).name).toBe('Tạm')
  await context.close()
})

test('bản nháp Backlog: bắt điền đủ, chụp lại nhật ký, sao chép được', async ({ browser }) => {
  const context = await newPerson(browser)
  const page = await context.newPage()
  await page.goto(`${ON}/users?q=lan`)
  await choose(page, 'delete-retry')
  await button(page, 'Xóa Lan Hương').click()
  await expect(page.getByRole('alert')).toContainText('HTTP 500')

  await button(page, 'Chia sẻ').click()
  await expect(button(page, 'Tải file')).toBeFocused()
  // What the person searched for is left out.
  await expect(page.getByLabel('Màn hình')).toHaveValue(`${ON}/users`)
  await expect(page.getByLabel('Bản build')).toHaveValue(/^[0-9a-f]{7,}(-dirty)?$/)
  const copy = button(page, 'Sao chép nội dung')
  await expect(copy).toBeDisabled()
  await expect(page.getByText('Còn thiếu: kết quả thực tế')).toBeVisible()
  await expect(page.getByLabel('Các bước')).toHaveValue(
    /\n3\. Mở trang Thành viên, bấm Xóa ở dòng Lan Hương\.\n4\. Bấm Thử lại\.$/,
  )
  await page.getByLabel('Kết quả thực tế').fill('Dòng biến mất')

  // Collapsing keeps the text. What the app does meanwhile is not added.
  await button(page, 'Thu gọn').click()
  await button(page, 'Thử lại').click()
  await expect(total(page)).toHaveText('0 thành viên')
  await page.getByRole('button', { name: 'Dữ liệu giả' }).click()
  await page.getByLabel('Kết quả mong đợi').fill('Dòng vẫn còn')
  await copy.click()
  await expect(page.getByText('Đã sao chép')).toBeVisible()
  // Pasted like a person does, because reading the clipboard is not allowed in every browser.
  const paper = await context.newPage()
  await paper.setContent('<textarea></textarea>')
  await paper.locator('textarea').press('ControlOrMeta+V')
  const text = await paper.locator('textarea').inputValue()
  await paper.close()
  expect(text).toContain('3. Mở trang Thành viên, bấm Xóa ở dòng Lan Hương.\n4. Bấm Thử lại.')
  expect(text).toContain('Kết quả mong đợi:\nDòng vẫn còn')
  expect(text).toContain('File đính kèm: delete-retry.v1.json')
  expect(text).toContain('- Xóa thành viên (users.delete), lượt 1: 500')
  expect(text).not.toContain('(users.delete), lượt 2')

  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('denied'))
  })
  await copy.click()
  await expect(page.getByText('Nội dung đã được chọn')).toBeVisible()
  await expect(page.getByLabel('Xem trước')).toBeFocused()
  await context.close()
})

test('màn hình 360x640: nhập và chia sẻ không tràn ngang', async ({ browser }) => {
  const context = await newPerson(browser)
  const page = await context.newPage()
  await page.setViewportSize({ width: 360, height: 640 })
  await openUsers(page)
  const overflow = () =>
    page.locator('aside .body').evaluate((body) => body.scrollWidth - body.clientWidth)
  await saveEdited(page, 'tên-rất-dài-không-có-khoảng-trắng-'.repeat(3))
  expect(await overflow()).toBe(0)
  const { text } = await download(page)
  await button(page, 'Chia sẻ').click()
  await button(page, 'Sao chép nội dung').scrollIntoViewIfNeeded()
  expect(await overflow()).toBe(0)
  await button(page, 'Đóng').click()
  const renamed = JSON.stringify({ ...JSON.parse(text), id: 'x'.repeat(64) })
  await pick(page, renamed, `${'f'.repeat(100)}.json`)
  await expect(button(page, 'Lưu và chạy')).toBeVisible()
  expect(await overflow()).toBe(0)
  await context.close()
})

test('tạo từ mẫu: một lần bấm ra trạng thái mới, bấm lại thì không nhân đôi', async ({
  browser,
}) => {
  const context = await newPerson(browser)
  const page = await openUsers(await context.newPage())
  await button(page, 'Tạo kịch bản').click()
  await option(page, 'Lỗi 500, thử lại thì được').click()
  await expectRunning(page, 'normal-retry')
  // The new one is at the end of the list, and still in view.
  await expect(running(page)).toBeFocused()
  await expect(running(page)).toBeInViewport()
  // This app tries twice more by itself. The error stays until somebody presses something.
  await expect(page.getByText('HTTP 500')).toBeVisible()
  await button(page, 'Sang phải').click()
  await button(page, 'Tải lại').click()
  await expect(total(page)).toHaveText('2 thành viên')
  // It is at the end of the list. All of it stays visible after the first calls are reported.
  await expect(page.getByText('Vừa gọi')).toBeVisible()
  await expect(page.getByRole('listitem').filter({ has: running(page) })).toBeInViewport({
    ratio: 1,
  })
  const log = await openLog(page)
  await expect(log.getByRole('row', { name: 'users.list 1 500' })).toBeVisible()
  await expect(log.getByRole('row', { name: 'users.list 3 500' })).toBeVisible()
  await expect(log.getByRole('row', { name: 'users.list 4 200' })).toBeVisible()

  await runScenario(page, 'normal')
  await button(page, 'Tạo kịch bản').click()
  await option(page, 'Lỗi 500, thử lại thì được').click()
  await expectRunning(page, 'normal-retry')
  await expect(group(page, LIBRARY)).toHaveText(['Lỗi 500, thử lại thì được (Bình thường)'])
  await context.close()
})

test('mẫu cho một API: chỉ API đó đổi, tạo tiếp thì vẫn từ kịch bản gốc', async ({ browser }) => {
  const context = await newPerson(browser)
  const page = await openUsers(await context.newPage())
  const target = page.getByLabel('Áp dụng mẫu cho')
  await button(page, 'Tạo kịch bản').click()
  await target.selectOption('Chỉ Xóa thành viên (users.delete)')
  // Deleting answers without a list.
  await expect(option(page, 'Danh sách rỗng')).toBeDisabled()
  await option(page, 'Lỗi server 500').click()
  await expectRunning(page, 'normal-users-delete-error')
  await expect(total(page)).toHaveText('2 thành viên')
  await expect(running(page)).toHaveAccessibleDescription(
    'Làm gì để thấy: Dùng chức năng “Xóa thành viên”.',
  )
  await button(page, 'Xóa Lan Hương').click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(total(page)).toHaveText('2 thành viên')

  await button(page, 'Tạo kịch bản').click()
  await expect(page.getByLabel('Dựa trên dữ liệu và API của')).toHaveValue('normal')
  await target.selectOption('Chỉ Danh sách thành viên (users.list)')
  await option(page, 'Danh sách rỗng').click()
  await expectRunning(page, 'normal-users-list-empty')
  await expect(total(page)).toHaveText('0 thành viên')
  await expect(group(page, LIBRARY)).toHaveText([
    'Danh sách rỗng: Danh sách thành viên (Bình thường)',
    'Lỗi server 500: Xóa thành viên (Bình thường)',
  ])

  // The same rows are still there for the others.
  await page.getByRole('link', { name: 'Tổng quan' }).click()
  await expect(page.getByText('Lan Hương đã tham gia')).toBeVisible()
  await context.close()
})

test('tự soạn: chỉ lưu khi bấm Tạo và chạy, id lấy từ tên, trùng tên không ghi đè', async ({
  browser,
}) => {
  const context = await newPerson(browser)
  const page = await openUsers(await context.newPage())
  const name = page.getByLabel('Tên kịch bản')
  const write = async () => {
    await button(page, 'Tạo kịch bản').click()
    await page.getByLabel('Dựa trên dữ liệu và API của').selectOption('Danh sách rỗng')
    await option(page, 'Tự soạn').click()
    // Typing replaces the suggested name.
    await expect(name).toBeFocused()
    await page.keyboard.type('Đội chưa có ai')
  }

  await write()
  await button(page, 'Hủy').click()
  await button(page, 'Bỏ hết').click()
  await button(page, 'Đóng').click()
  await expect(button(page, 'Tạo kịch bản')).toBeFocused()
  await expectRunning(page, 'normal')
  await expect(group(page, LIBRARY)).toHaveCount(0)

  await write()
  await button(page, 'Tạo và chạy').click()
  await expectRunning(page, 'doi-chua-co-ai')
  await expect(total(page)).toHaveText('0 thành viên')

  await write()
  await button(page, 'Tạo và chạy').click()
  await expectRunning(page, 'doi-chua-co-ai-2')
  await expect(group(page, LIBRARY)).toHaveText(['Đội chưa có ai', 'Đội chưa có ai'])
  await context.close()
})
