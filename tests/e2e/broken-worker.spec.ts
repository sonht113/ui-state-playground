// Files start in the order of their names. This one goes first because one test in it waits
// 10 seconds: started last, it would keep the whole run waiting.
import { expect } from '@playwright/test'
import { startWithPanelOpen } from './helpers.ts'
import { test } from './servers.ts'

test.describe.configure({ mode: 'parallel' })
test.use({ baseURL: ({ demo }, use) => use(demo.onUrl) })

// Elsewhere Playwright does not see the request for the worker script.
test.skip(({ browserName }) => browserName !== 'chromium', 'only Chrome')

test.beforeEach(async ({ context, request }) => {
  await startWithPanelOpen(context)
  await request.post('/__test/reset')
})

test('thiếu worker thì dừng app, không gọi API thật', async ({ page, context, request }) => {
  await context.route('**/mockServiceWorker.js', (route) => route.fulfill({ status: 404 }))
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('app test đã dừng')
  expect((await (await request.get('/__test/counter')).json()).apiRequests).toBe(0)
})

test('worker không bao giờ sẵn sàng thì báo lỗi, không để trang trắng', async ({
  page,
  context,
  request,
}) => {
  await context.route('**/mockServiceWorker.js', () => {})
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('Service worker chưa sẵn sàng', {
    timeout: 15_000,
  })
  expect((await (await request.get('/__test/counter')).json()).apiRequests).toBe(0)
})
