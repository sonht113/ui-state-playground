import { expect, type Page } from '@playwright/test'
import { openTab, startWithPanelOpen } from './helpers.ts'
import { test } from './servers.ts'

test.describe.configure({ mode: 'parallel' })

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
const total = (page: Page) => page.getByTestId('total')
const row = (page: Page, key: string) => page.locator(`[data-case="${key}"]`)
const detail = (page: Page) => page.locator('.detail')
const preview = (page: Page) => page.getByRole('group', { name: 'Xem trước' })

const SHEET = [
  'Mã\tMàn hình\tTên test case\tCác bước\tKết quả mong đợi',
  'TC-01\t/users\tDanh sách rỗng\t"1. Mở màn Thành viên\n2. Nhìn bảng"\tKhông có dòng nào',
  'TC-02\t/users\tĐổi màu nút\t1. Rê chuột\tNút đậm hơn',
].join('\n')

const ANSWER = `Kết quả đây:

\`\`\`\`md
## TC-01: Danh sách chưa có ai
Trang: /users
Điều kiện: Đã đăng nhập
Bước:
1. Mở màn Thành viên
Mong đợi:
- Bảng trống
API:
- GET /users: rỗng

## TC-02: Lỗi rồi bấm thử lại
Trang: /users
Bước:
1. Mở màn Thành viên
2. Bấm Tải lại
Mong đợi:
- Lần sau có danh sách
API:
- GET /users: lỗi 500 rồi thành công

## TC-03: Tên dài
Trang: /users
Bước:
1. Mở màn Thành viên
Mong đợi:
- Không vỡ bảng
API:
- GET /users: 12 dòng
  [{ "name": "Một cái tên rất dài để thử" }]

## TC-04: Chưa có hoạt động
Trang: /
Bước:
1. Mở Tổng quan
Mong đợi:
- Danh sách hoạt động trống
API:
- GET /activities: rỗng

## TC-05: Xuất file
Trang: /users
Bước:
1. Bấm Xuất
Mong đợi:
- Có file
API:
- GET /users/export: lỗi 500

## TC-06: Email chào mừng
Trang: /users
Bước:
1. Thêm thành viên
Mong đợi:
- Có email
API thật: phải gửi email thật
\`\`\`\`

Chúc bạn test vui!`

async function open(page: Page, url: string, path = '/users') {
  await startWithPanelOpen(page.context())
  await page.goto(`${url}${path}`)
  await expect(button(page, 'Test case')).toBeVisible()
  await openTab(page, 'Test case')
}
async function add(page: Page, text: string) {
  await button(page, /^Thêm( test case)?$/)
    .first()
    .click()
  await page.getByLabel('Dán câu trả lời của AI').fill(text)
  await button(page, /^Lưu \d+ test case/).click()
}
/** Only the text of the panel, in a browser that does not let tests read the clipboard. */
const watchClipboard = (page: Page) =>
  page.addInitScript(() => {
    navigator.clipboard.writeText = (text) => {
      ;(window as unknown as { copied: string }).copied = text
      return Promise.resolve()
    }
  })
const copied = (page: Page) => page.evaluate(() => (window as unknown as { copied: string }).copied)

test('AI trả thiếu: báo thiếu cái nào, hỏi tiếp phần còn lại, lưu dở vẫn làm tiếp được', async ({
  page,
  pilot,
}) => {
  await watchClipboard(page)
  await open(page, pilot.onUrl)
  await button(page, 'Thêm test case').click()
  const code = (at: number) => `TC-${String(at).padStart(2, '0')}`
  const all = Array.from({ length: 12 }, (_, at) => at + 1)
  const sheet = [
    'Mã\tTên\tCác bước\tKết quả mong đợi',
    ...all.map((at) => `${code(at)}\tTình huống ${at}\t1. Mở\tĐúng`),
  ].join('\n')
  const say = (...cases: number[]) =>
    cases
      .map((at) => `## ${code(at)}: Tình huống ${at}\nTrang: /users\nBước:\n1. Mở\nAPI:\n`)
      .join('\n')
  const answer = page.getByLabel('Dán câu trả lời của AI')
  const warning = page.getByRole('group', { name: 'AI trả lời thiếu' })
  await page.getByLabel('Dán test case từ sheet').fill(sheet)
  await expect(warning).toHaveCount(0)
  await answer.fill(`${say(1, 2, 3)}\n## TC-04: Tình huống 4\nBước:\n1. M`)
  await expect(warning).toContainText(
    'AI trả thiếu 8 trong 12 test case: TC-05, TC-06, TC-07, TC-08, TC-09, TC-10 và 2 cái nữa.',
  )
  await expect(warning).toContainText('TC-04 có vẻ bị cắt giữa chừng.')
  await button(page, 'Sao chép cho 9 cái còn lại').click()
  const prompt = await copied(page)
  expect(prompt).toContain('Chỉ chuyển 9 test case sau')
  expect(prompt).toContain('  - TC-04: Tình huống 4\n  - TC-05: Tình huống 5\n')
  expect(prompt).not.toContain('  - TC-03')
  await expect(warning).toContainText('dán câu trả lời vào cuối ô bên trên')
  // Ready for the next part, below what is there.
  await expect(answer).toBeFocused()
  await page.keyboard.insertText(say(4, 5, 6))
  await expect(warning).toContainText('AI trả thiếu 6 trong 12 test case: TC-07')
  await expect(warning).not.toContainText('bị cắt')

  // Saved as it is. The rest can be added later.
  await button(page, 'Lưu 6 test case').click()
  await expect(row(page, 'tc-06')).toBeVisible()
  await button(page, /^Thêm$/).click()
  await expect(page.getByText('Đã lưu 6 trong 12 test case, còn 6.')).toBeVisible()
  await button(page, 'Sao chép cho 6 cái còn lại').click()
  expect(await copied(page)).toContain('Chỉ chuyển 6 test case sau')
  await answer.fill(say(7, 8, 9, 10, 11, 12))
  await expect(warning).toHaveCount(0)
  await button(page, 'Lưu 6 test case').click()
  await expect(page.locator('[data-case]')).toHaveCount(12)

  // All of it is there, so the next sheet starts empty.
  await button(page, /^Thêm$/).click()
  await expect(page.getByLabel('Dán test case từ sheet')).toHaveValue('')
})

test('từ sheet qua AI tới danh sách: xem trước, lưu, bấm là app đổi, ghi kết quả', async ({
  page,
  pilot,
}) => {
  await watchClipboard(page)
  await open(page, pilot.onUrl)
  await expect(total(page)).toHaveText('2 thành viên')
  await expect(page.getByText('panel đang biết 8 API')).toBeVisible()
  await button(page, 'Thêm test case').click()
  const sheet = page.getByLabel('Dán test case từ sheet')
  await expect(sheet).toBeFocused()
  await sheet.fill(SHEET)
  await expect(page.getByText('Đọc được 2 test case')).toBeVisible()
  await button(page, 'Sao chép câu lệnh').click()
  await expect(button(page, 'Đã sao chép')).toBeVisible()
  const prompt = await copied(page)
  expect(prompt).toContain('- GET /users (Danh sách thành viên): danh sách, mỗi dòng: { id, name')
  expect(prompt).toContain('- /users: gọi GET /users')
  expect(prompt).toContain('TC-02\t/users\tĐổi màu nút')
  // No data of the app leaves with it.
  expect(prompt).not.toContain('Lan Hương')

  await page.getByLabel('Dán câu trả lời của AI').fill(ANSWER)
  await expect(preview(page)).toContainText('4 sẵn sàng')
  await expect(preview(page)).toContainText('1 chưa chạy được')
  await expect(preview(page)).toContainText('1 cần API thật')
  await expect(preview(page)).toContainText('File API chưa có: GET /users/export')
  await button(page, 'Lưu 6 test case').click()

  await expect(page.getByRole('group', { name: 'Màn hình này' }).locator('li')).toHaveCount(5)
  await expect(row(page, 'tc-04')).toBeHidden()
  await row(page, 'tc-01').click()
  await expect(total(page)).toHaveText('0 thành viên')
  await expect(row(page, 'tc-01')).toHaveAttribute('aria-current', 'true')
  await expect(detail(page)).toContainText('Đã đăng nhập')
  await expect(detail(page)).toContainText('- Bảng trống')
  await button(page, 'Đạt').first().click()
  await button(page, 'Tiếp: TC-02').click()
  await expect(page.getByText('HTTP 500')).toBeVisible()
  await expect(row(page, 'tc-02')).toBeFocused()
  await page.getByRole('main').getByRole('button', { name: 'Tải lại' }).click()
  await expect(total(page)).toHaveText('2 thành viên')
  await row(page, 'tc-03').click()
  await expect(total(page)).toHaveText('12 thành viên')
  await expect(page.getByRole('link', { name: 'Một cái tên rất dài để thử' })).toBeVisible()
  await button(page, 'Không đạt').click()

  await expect(page.getByText('2/6 đã test')).toBeVisible()
  await button(page, 'Thao tác với test case').click()
  await button(page, 'Sao chép kết quả').click()
  await expect(page.getByText('Đã sao chép. Dán vào sheet.')).toBeVisible()
  const lines = (await copied(page)).split('\n').map((line) => line.split('\t').slice(0, 3))
  expect(lines.slice(0, 4)).toEqual([
    ['Mã', 'Tên', 'Kết quả'],
    ['TC-01', 'Danh sách chưa có ai', 'Đạt'],
    ['TC-02', 'Lỗi rồi bấm thử lại', ''],
    ['TC-03', 'Tên dài', 'Không đạt'],
  ])

  // The report starts from the test case.
  await button(page, 'Báo lỗi').click()
  await expect(page.getByLabel('Các bước')).toHaveValue(/\n3\. Mở màn Thành viên$/)
  await expect(page.getByLabel('Kết quả mong đợi')).toHaveValue('- Không vỡ bảng')
})

test('test case của màn khác: mở màn đó, tải lại vẫn đúng chỗ và đúng tình huống', async ({
  page,
  pilot,
}) => {
  await open(page, pilot.onUrl)
  await add(page, ANSWER)
  await page.locator('summary').filter({ hasText: /^\/ / }).click()
  await row(page, 'tc-04').click()
  await button(page, 'Mở màn hình').click()
  await expect(page.getByRole('heading', { name: 'Tổng quan', level: 1 })).toBeVisible()
  await expect(row(page, 'tc-04')).toHaveAttribute('aria-current', 'true')
  await expect(detail(page)).toContainText('Danh sách hoạt động trống')
  await expect(button(page, 'Mở màn hình')).toHaveCount(0)
})

test('test case thiếu API hoặc cần API thật nói rõ phải làm gì', async ({ page, pilot }) => {
  await open(page, pilot.onUrl)
  await add(page, ANSWER)
  await row(page, 'tc-05').click()
  await expect(detail(page)).toContainText('Panel chưa biết API: GET /users/export')
  await expect(detail(page).getByRole('button', { name: 'Nhập file API' })).toBeVisible()
  await expect(detail(page).getByRole('button', { name: 'Chạy' })).toHaveCount(0)

  await row(page, 'tc-06').click()
  await expect(detail(page)).toContainText('phải gửi email thật')
  await button(page, 'Dùng API thật').click()
  await expect(total(page)).toHaveText('36 thành viên')
  await page.getByRole('switch').click()
  // Back at the same place, to write down how it went.
  await expect(detail(page)).toContainText('phải gửi email thật')
  await button(page, 'Đạt').first().click()
  await expect(page.getByText('1/6 đã test')).toBeVisible()
})

test('dùng thẳng sheet: panel đoán, QC đổi tình huống, sửa tay, về bản gốc', async ({
  page,
  pilot,
}) => {
  await open(page, pilot.onUrl)
  await button(page, 'Thêm test case').click()
  await page.getByLabel('Dán test case từ sheet').fill(SHEET)
  await button(page, 'Bỏ qua AI').click()
  await expect(preview(page)).toContainText('1 chưa rõ API')
  await button(page, 'Lưu 2 test case').click()
  await row(page, 'tc-01').click()
  await expect(total(page)).toHaveText('0 thành viên')
  await expect(detail(page)).toContainText('Panel đoán từ tên test case')

  await row(page, 'tc-02').click()
  await expect(total(page)).toHaveText('2 thành viên')
  // Already open, because the text does not say what to do.
  const list = detail(page).getByRole('group', { name: 'Danh sách thành viên' })
  await list.getByRole('button', { name: 'Lỗi 500' }).click()
  await expect(page.getByText('HTTP 500')).toBeVisible()
  await expect(row(page, 'tc-02')).toContainText('lỗi 500')
  await button(page, 'Về bản gốc').click()
  await expect(total(page)).toHaveText('2 thành viên')

  await button(page, 'Sửa').click()
  await page.getByLabel('Tên kịch bản').fill('Tự sửa')
  await button(page, 'Áp dụng').click()
  await expect(row(page, 'tc-02')).toContainText('đã sửa tay')
  await expect(row(page, 'tc-02')).toHaveAttribute('aria-current', 'true')

  // The new version asks before it takes that away.
  await page.getByRole('button', { name: 'Thêm', exact: true }).click()
  await page.getByLabel('Dán câu trả lời của AI').fill(ANSWER)
  await expect(preview(page)).toContainText('2 test case trùng mã')
  await page.getByLabel(/^Giữ phần bạn đã đổi/).uncheck()
  await button(page, 'Lưu 6 test case').click()
  await expect(row(page, 'tc-02')).toContainText('Lỗi rồi bấm thử lại')
  await expect(row(page, 'tc-02')).not.toContainText('đã sửa tay')
})

test('tab khác thấy ngay, xóa thì hỏi lại, màn hình hẹp không tràn', async ({ page, pilot }) => {
  await open(page, pilot.onUrl)
  await add(page, ANSWER)
  const other = await page.context().newPage()
  await other.setViewportSize({ width: 360, height: 640 })
  await other.goto(`${pilot.onUrl}/users`)
  await openTab(other, 'Test case')
  await expect(row(other, 'tc-01')).toBeVisible()
  await row(page, 'tc-01').click()
  await button(page, 'Đạt').first().click()
  await expect(row(other, 'tc-01').getByRole('img', { name: 'Đạt', exact: true })).toBeVisible()
  await row(other, 'tc-02').click()
  const overflow = await other
    .getByRole('complementary', { name: 'Playground' })
    .evaluate((panel) =>
      [panel, ...panel.querySelectorAll('.tabs, .body, li, .detail')]
        .filter((item) => item.scrollWidth > item.clientWidth + 1)
        .map((item) => item.className || item.tagName),
    )
  expect(overflow).toEqual([])

  await button(page, 'Xóa').click()
  await expect(row(page, 'tc-01')).toBeVisible()
  await button(page, 'Xóa hẳn').click()
  await expect(row(page, 'tc-01')).toHaveCount(0)
  await expect(row(other, 'tc-01')).toHaveCount(0)
  await button(page, 'Thao tác với test case').click()
  await button(page, 'Xóa tất cả').click()
  await button(page, 'Xóa hết').click()
  await expect(button(page, 'Thêm test case')).toBeVisible()
})
