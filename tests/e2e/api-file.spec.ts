import { expect, type Page } from '@playwright/test'
import { pilotApi } from '../support/openapi.ts'
import { openTab, startWithPanelOpen } from './helpers.ts'
import { test } from './servers.ts'

test.describe.configure({ mode: 'parallel' })

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
const total = (page: Page) => page.getByTestId('total')
const preview = (page: Page) => page.getByRole('group', { name: 'File API', exact: true })
const inUse = (page: Page) => page.getByRole('group', { name: 'File API đang dùng' })

/** Opens the app the way it is when the developer declared no API at all. */
async function openBare(page: Page, url: string) {
  await startWithPanelOpen(page.context())
  await page.addInitScript(() => sessionStorage.setItem('pilot:lab', '{"noApis":true}'))
  await page.goto(`${url}/users`)
  await expect(page.getByText('HTTP 501')).toBeVisible()
}

async function choose(page: Page, content: unknown, name = 'swagger.json') {
  const buffer = Buffer.from(typeof content === 'string' ? content : JSON.stringify(content))
  const file = { name, mimeType: 'application/json', buffer }
  await page.getByLabel('File .json').setInputFiles(file)
}
async function use(page: Page, content: unknown) {
  await openTab(page, 'Kịch bản')
  await button(page, 'Nhập file').first().click()
  await choose(page, content)
  await button(page, 'và tải lại trang').click()
  await expect(page.getByText('Đang dùng file “Pilot API”')).toBeVisible()
}

test('app chưa khai báo API nào: nhập file của dev là chạy, có tình huống cho từng API', async ({
  page,
  pilot,
}) => {
  await openBare(page, pilot.onUrl)
  await page.getByRole('group', { name: 'Cho màn hình này' }).getByText('chưa khai báo').waitFor()
  await use(page, pilotApi())

  await expect(total(page)).toHaveText('25 thành viên')
  await expect(page.locator('main tbody tr')).toHaveCount(10)
  const list = page.getByRole('group', { name: 'Danh sách người dùng' })
  await list.getByRole('button', { name: 'Rỗng' }).click()
  await expect(total(page)).toHaveText('0 thành viên')
  await list.getByRole('button', { name: 'Rỗng' }).click()
  await expect(total(page)).toHaveText('25 thành viên')

  // Rows change as with the APIs that the code declares.
  await page.locator('main tbody tr').first().getByRole('button', { name: /^Xóa/ }).click()
  await expect(total(page)).toHaveText('24 thành viên')

  // The panel makes a scenario from it, and shows its rows for editing.
  await button(page, 'Sửa').click()
  await expect(page.getByRole('region', { name: 'Sửa kịch bản' })).toContainText('users')
  await button(page, 'Bỏ thay đổi').click()
  await page.reload()
  await expect(total(page)).toHaveText('25 thành viên')
  await expect(page.getByText('Đang dùng file')).toHaveCount(0)
})

test('file cùng tên thay bản cũ và nói trước cái gì sẽ hỏng, gỡ ra thì về như đầu', async ({
  page,
  pilot,
}) => {
  await openBare(page, pilot.onUrl)
  await use(page, pilotApi())
  await expect(total(page)).toHaveText('25 thành viên')
  const list = page.getByRole('group', { name: 'Danh sách người dùng' })
  await list.getByRole('button', { name: 'Lỗi 500' }).click()
  await button(page, 'Lưu').click()

  const next = pilotApi('2.0')
  delete next.paths['/api/users']
  next.paths['/api/reports'] = { get: { summary: 'Báo cáo', responses: { 200: {} } } }
  await button(page, 'Nhập file').click()
  await expect(inUse(page)).toContainText('bản 1.0')
  await choose(page, next)
  await expect(preview(page)).toContainText('Thay cho bản đang dùng (1.0)')
  await expect(preview(page).locator('.counts')).toHaveText(/5 API\s*1 mới\s*0 đổi\s*2 bị bỏ/)
  await expect(page.getByText('Sẽ không chạy được vì dùng API bị bỏ')).toContainText('Lỗi server')
  await button(page, 'Đóng').click()
  await use(page, pilotApi('2.0'))

  await button(page, 'Nhập file').click()
  await expect(inUse(page).getByRole('listitem')).toHaveCount(1)
  await expect(inUse(page)).toContainText('bản 2.0')
  await inUse(page).getByRole('button', { name: 'Gỡ' }).click()
  await button(page, 'Gỡ và tải lại trang').click()
  await expect(page.getByText('HTTP 501')).toBeVisible()
})

test('app đã khai báo thì phần khai báo thắng, file chỉ thêm API còn thiếu', async ({
  page,
  pilot,
}) => {
  await startWithPanelOpen(page.context())
  await page.goto(`${pilot.onUrl}/users`)
  await expect(total(page)).toHaveText('2 thành viên')
  const file = pilotApi()
  file.paths['/api/teams/{id}'] = {
    get: {
      responses: {
        200: {
          content: {
            'application/json': {
              schema: { type: 'object', properties: { id: {}, name: { type: 'string' } } },
            },
          },
        },
      },
    },
  }
  await use(page, file)
  await expect(total(page)).toHaveText('2 thành viên')
  await expect(page.getByRole('group', { name: 'Danh sách thành viên' })).toBeVisible()
  const team = await page.evaluate(async () => (await fetch('/api/teams/7')).json())
  expect(team).toHaveProperty('name')
})

test('file không dùng được thì nói lý do, app giữ nguyên', async ({ page, pilot }) => {
  await startWithPanelOpen(page.context())
  await page.goto(`${pilot.onUrl}/users`)
  await button(page, 'Nhập file').click()
  const error = page.getByRole('region', { name: 'Nhập file' }).locator('.error')

  await choose(page, 'openapi: 3.0.3\ninfo:\n  title: Pilot', 'swagger.yaml')
  await expect(error).toContainText('YAML')
  await choose(page, { swagger: '2.0', paths: {} })
  await expect(error).toContainText('swagger.json')
  const other = JSON.stringify(pilotApi()).replaceAll('/api/', '/other/')
  await choose(page, other)
  await expect(error).toContainText('không API nào nằm dưới /api/')
  // A scenario that was made with a file that is not here.
  await choose(page, {
    version: 1,
    id: 'x',
    name: 'X',
    fixtures: {},
    rules: [{ endpoint: 'reports.list', responses: [{ status: 200 }], afterLast: 'repeatLast' }],
  })
  await expect(error).toContainText('xin file đó và nhập trước')
  await expect(total(page)).toHaveText('2 thành viên')
})

test('file đã lưu làm app không chạy được thì bị bỏ qua, panel vẫn mở để gỡ', async ({
  page,
  pilot,
}) => {
  await startWithPanelOpen(page.context())
  await page.goto(`${pilot.onUrl}/users`)
  await expect(total(page)).toHaveText('2 thành viên')
  // Written by hand, because the panel refuses it.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('ui-state-playground-files')
        open.onerror = () => reject(open.error ?? new Error('open'))
        open.onsuccess = () => {
          const change = open.result.transaction('api', 'readwrite')
          change.objectStore('api').put({ name: 'Broken', at: 1, content: { openapi: '3.0.0' } })
          change.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
  )
  await page.reload()
  await expect(total(page)).toHaveText('2 thành viên')
  await expect(page.getByText('File API “Broken” không hợp với bản app này')).toBeVisible()
  await button(page, 'Nhập file').click()
  await expect(inUse(page)).toContainText('Đang bị bỏ qua')
  await inUse(page).getByRole('button', { name: 'Gỡ' }).click()
  await button(page, 'Gỡ và tải lại trang').click()
  await expect(total(page)).toHaveText('2 thành viên')
  await expect(page.getByText('Broken')).toHaveCount(0)
})
