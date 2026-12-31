import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, type Page } from '@playwright/test'
import { openLog, openTab, runScenario, showJson, startWithPanelOpen, unfold } from './helpers.ts'
import { test } from './servers.ts'

const rows = (page: Page) => page.locator('main li span')

test.describe.configure({ mode: 'parallel' })
test.use({ baseURL: ({ demo }, use) => use(demo.onUrl) })

test.beforeEach(async ({ context, request }) => {
  await startWithPanelOpen(context)
  await request.post('/__test/reset')
})

test('bộ đếm tăng khi tắt mock, bằng 0 khi bật mock', async ({ page, request }) => {
  const count = async () => (await (await request.get('/__test/counter')).json()).apiRequests
  await page.goto('/?real')
  await expect(rows(page)).toHaveText(['1 · Server test 1', '2 · Server test 2'])
  expect(await count()).toBe(1)

  await request.post('/__test/reset')
  await page.goto('/')
  await expect(rows(page)).toHaveCount(2)
  const status = await page.evaluate(
    async () => (await fetch('/api/other', { method: 'PUT' })).status,
  )
  expect(status).toBe(501)
  expect(await count()).toBe(0)
})

test('app gọi API trước khi Playground bật thì panel và console báo', async ({ page, request }) => {
  const warnings: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'warning') warnings.push(message.text())
  })
  const note = page.getByText('App đã gọi API thật trước khi Playground bật.')
  await page.goto('/')
  await expect(rows(page)).toHaveCount(2)
  await expect(note).toHaveCount(0)
  const promise = page.getByText('API thật không bị gọi.')
  await expect(promise).toBeVisible()

  // Like an app whose router loads data as soon as it is imported.
  await page.addInitScript(() => void fetch('/api/users').then((response) => response.json()))
  await page.reload()
  await expect(note).toBeVisible()
  await expect(promise).toHaveCount(0)
  await expect(rows(page)).toHaveCount(2)
  expect(warnings).toEqual([expect.stringContaining('trước khi Playground bật')])
  expect((await (await request.get('/__test/counter')).json()).apiRequests).toBe(1)
})

test('xóa ngoài kịch bản bị chặn, nhật ký nói rõ lý do', async ({ page, request }) => {
  await page.goto('/')
  await runScenario(page, 'users-delete-retry')
  await page.getByRole('button', { name: 'Xóa Minh Anh' }).click()
  await expect(page.getByRole('alert')).toContainText('Không xóa được Minh Anh')
  await expect(rows(page)).toHaveCount(2)
  await expect(await openLog(page)).toContainText('501, ngoài kịch bản')
  expect((await (await request.get('/__test/counter')).json()).apiRequests).toBe(0)
})

test('cùng một file: UI bị lỗi mất dòng ở 500, UI đã sửa chỉ mất dòng ở 204', async ({ page }) => {
  await page.goto('/')
  const log = page.getByRole('region', { name: 'Nhật ký gọi API' })
  const remove = async (name: string) => {
    await page.getByRole('button', { name, exact: true }).click()
  }
  await runScenario(page, 'users-delete-retry')
  await page.getByLabel('Dùng bản UI bị lỗi').check()
  await remove('Xóa Lan Hương')
  await openLog(page)
  await expect(log.getByRole('row').nth(1)).toContainText('500')
  await expect(rows(page)).toHaveText(['7 · Minh Anh'])

  await page.getByLabel('Dùng bản UI bị lỗi').uncheck()
  await openTab(page, 'Kịch bản')
  await page.getByRole('button', { name: 'Chạy lại' }).click()
  await expect(rows(page)).toHaveCount(2)
  await remove('Xóa Lan Hương')
  await expect(page.getByRole('alert')).toContainText('Không xóa được Lan Hương')
  await expect(rows(page)).toHaveCount(2)
  await remove('Thử lại')
  await expect(rows(page)).toHaveText(['7 · Minh Anh'])
  await openLog(page)
  // Newest first: the reload after the 204, then both deletes.
  await expect(log.getByRole('row')).toHaveCount(5)
  await expect(log.getByRole('row').nth(2)).toContainText('users.delete2204')
  await expect(log.getByRole('row').nth(3)).toContainText('users.delete1500')
})

test('tab không được báo là worker đã sẵn sàng thì tự tải lại một lần', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await expect(rows(page)).toHaveCount(2)
  const second = await context.newPage()
  // What Safari does to a tab that opens while another one is starting the worker.
  await second.addInitScript(() => {
    const loads = Number(sessionStorage.getItem('loads')) + 1
    sessionStorage.setItem('loads', String(loads))
    if (loads > 1) return
    Object.defineProperty(ServiceWorker.prototype, 'state', { get: () => 'activating' })
  })
  await second.goto('/')
  await expect(rows(second)).toHaveCount(2)
  expect(await second.evaluate(() => sessionStorage.getItem('loads'))).toBe('2')
  expect(await second.evaluate(() => sessionStorage.getItem('playground:reloaded'))).toBeNull()
})

test('tắt Playground: app gọi API thật và xóa được', async ({ page, request, demo }) => {
  await request.post(`${demo.offUrl}/__test/reset`)
  await page.goto(demo.offUrl)
  await expect(rows(page)).toHaveText(['1 · Server test 1', '2 · Server test 2'])
  await expect(page.getByLabel('Playground')).toHaveCount(0)
  await page.getByRole('button', { name: 'Xóa Server test 2' }).click()
  await expect(rows(page)).toHaveText(['1 · Server test 1'])
  // GET, DELETE, GET.
  expect((await (await request.get(`${demo.offUrl}/__test/counter`)).json()).apiRequests).toBe(3)
  expect(
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
  ).toBe(0)
})

test('sửa được khi app không khai báo cách tạo người dùng giả', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Sửa', exact: true }).click()
  await page.locator('summary', { hasText: 'users: 2 dòng' }).click()
  await expect(page.getByText('Tạo người dùng giả')).toHaveCount(0)
  await (await showJson(page)).fill('[{ "id": 1, "name": "Người mới" }]')
  // The rules of this scenario delete 7 and 42, which are gone now.
  await expect(page.getByText('Còn 2 lỗi')).toBeVisible()
  for (const id of [7, 42]) {
    const summary = page.locator('summary', { hasText: `id=${id}` })
    await summary.click()
    await unfold(page, 'Nâng cao')
    await page.getByRole('button', { name: `Bỏ API users.delete id=${id}` }).click()
  }
  await page.getByRole('button', { name: 'Áp dụng' }).click()
  await expect(page.getByText('Người mới')).toBeVisible()
})

test('build không có cờ thì không chứa Playground', () => {
  const files = readdirSync('apps/demo-react/dist', {
    recursive: true,
    withFileTypes: true,
  }).filter((file) => file.isFile())
  expect(files.length).toBeGreaterThan(1)
  for (const file of files) {
    expect(file.name).not.toBe('mockServiceWorker.js')
    expect(readFileSync(join(file.parentPath, file.name), 'utf8')).not.toMatch(
      /4319|Lan Hương|mockServiceWorker|__test|Tạo người dùng giả|田/,
    )
  }
})
