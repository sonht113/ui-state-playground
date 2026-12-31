import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { runScenario, startWithPanelOpen } from './helpers.ts'
import { test } from './servers.ts'

const power = (page: Page) => page.getByRole('switch', { name: 'Dữ liệu giả' })
const panel = (page: Page) => page.getByRole('complementary', { name: 'Playground' })
const total = (page: Page) => page.getByTestId('total')
const realRequests = async (request: APIRequestContext) =>
  (await (await request.get('/__test/counter')).json()).apiRequests
const workers = (page: Page) =>
  page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)

const REAL = '36 thành viên'
const FAKE = '2 thành viên'

/** As a build that everybody uses. */
const startOff = (page: Page) =>
  page.addInitScript(() => sessionStorage.setItem('pilot:lab', '{"startOff":true}'))

test.describe.configure({ mode: 'parallel' })
test.use({ baseURL: ({ pilot }, use) => use(pilot.onUrl) })
test.beforeEach(({ request }) => request.post('/__test/reset'))

test('bản dùng chung: mở lên là API thật, bật rồi tắt được', async ({ page, request }) => {
  await startOff(page)
  await page.goto('/users')
  await expect(total(page)).toHaveText(REAL)
  await expect(power(page)).not.toBeChecked()
  expect(await workers(page)).toBe(0)

  await power(page).click()
  await expect(total(page)).toHaveText(FAKE)
  await expect(panel(page)).toBeVisible()
  await expect(power(page)).toBeChecked()
  await runScenario(page, 'Danh sách rỗng')
  await expect(total(page)).toHaveText('0 thành viên')
  const before = await realRequests(request)
  await page.reload()
  await expect(total(page)).toHaveText('0 thành viên')
  expect(await realRequests(request)).toBe(before)

  await power(page).click()
  await expect(total(page)).toHaveText(REAL)
  await expect(panel(page)).toHaveCount(0)
  await expect(power(page)).not.toBeChecked()

  // The scenario is still the one that ran. With the keyboard this time.
  await power(page).focus()
  await page.keyboard.press('Space')
  await expect(total(page)).toHaveText('0 thành viên')
})

test('mỗi tab bật tắt riêng', async ({ page, context }) => {
  const other = await context.newPage()
  await startOff(page)
  await startOff(other)
  await page.goto('/users')
  await other.goto('/users')
  await power(page).click()
  await expect(total(page)).toHaveText(FAKE)
  await expect(total(other)).toHaveText(REAL)

  await other.getByRole('button', { name: 'Thêm thành viên' }).click()
  const form = other.getByRole('form')
  await form.getByLabel('Tên').fill('Thu Hà')
  await form.getByLabel('Email').fill('ha@test.example')
  await form.getByRole('button', { name: 'Lưu' }).click()
  await expect(total(other)).toHaveText('37 thành viên')
  await page.reload()
  await expect(total(page)).toHaveText(FAKE)

  await power(page).click()
  await expect(total(page)).toHaveText('37 thành viên')
})

test('bản mặc định bật sẵn, tắt trong panel thì tab đó dùng API thật', async ({
  page,
  context,
}) => {
  await startWithPanelOpen(context)
  await page.goto('/users')
  await expect(total(page)).toHaveText(FAKE)
  await power(page).click()
  await expect(total(page)).toHaveText(REAL)
  await page.reload()
  await expect(total(page)).toHaveText(REAL)

  const other = await context.newPage()
  await other.goto('/users')
  await expect(total(other)).toHaveText(FAKE)
})

test('đang soạn kịch bản thì không có nút tắt, vì tải lại sẽ mất phần đang soạn', async ({
  page,
  context,
}) => {
  await startWithPanelOpen(context)
  await page.goto('/users')
  await expect(power(page)).toBeVisible()
  await page.getByRole('complementary').getByRole('button', { name: 'Sửa', exact: true }).click()
  await expect(panel(page).getByText('Dữ liệu giả', { exact: true })).toBeVisible()
  await expect(power(page)).toHaveCount(0)
})

test('nút bật dời chỗ được, kéo xong không bật nhầm', async ({ page }) => {
  await startOff(page)
  await page.goto('/users')
  const box = await power(page).boundingBox()
  if (!box) throw new Error('No button')
  await page.mouse.move(box.x + 20, box.y + 20)
  await page.mouse.down()
  await page.mouse.move(120, box.y - 180, { steps: 5 })
  await page.mouse.up()
  const moved = await power(page).boundingBox()
  expect(moved?.x).toBe(12)
  expect(moved?.y).toBeLessThan(box.y - 150)
  await expect(power(page)).not.toBeChecked()
  await expect(total(page)).toHaveText(REAL)
})

test('không bật được thì nói lý do, và cho quay về API thật', async ({ page, request }) => {
  await startOff(page)
  await page.addInitScript(() => {
    ServiceWorkerContainer.prototype.register = () => Promise.reject(new Error('blocked'))
  })
  await page.goto('/users')
  await expect(total(page)).toHaveText(REAL)
  const before = await realRequests(request)
  await power(page).click()
  await expect(panel(page)).toContainText('Không chạy được /mockServiceWorker.js')
  await expect(total(page)).toHaveCount(0)
  expect(await realRequests(request)).toBe(before)

  await panel(page).getByRole('button', { name: 'Dùng API thật' }).click()
  await expect(total(page)).toHaveText(REAL)
  await expect(power(page)).not.toBeChecked()
})
