import { expect, test } from '@playwright/test'
import { startWithPanelOpen } from './helpers.ts'
import { DEMO } from './targets.ts'

test('QC creates a Backlog ticket with the reviewed report and scenario file', async ({
  context,
  page,
  request,
}) => {
  await startWithPanelOpen(context)
  await page.goto(DEMO.onUrl)
  await page.getByRole('button', { name: 'Chia sẻ', exact: true }).click()
  const create = page.getByRole('button', { name: 'Tạo ticket Backlog' })
  await expect(create).toBeDisabled()
  await page.getByLabel('Bản build').fill('test-build')
  await page.getByLabel('Các bước').fill('1. Tải lại danh sách.')
  await page.getByLabel('Kết quả thực tế').fill('Hiện dữ liệu cũ.')
  await page.getByLabel('Kết quả mong đợi').fill('Danh sách được tải lại.')
  await page.getByLabel('Tiêu đề ticket').fill('Không tải lại danh sách')
  await page.getByLabel('Project Backlog').selectOption('QA')
  const preview = await page.getByLabel('Xem trước').inputValue()
  await page.getByText('Xem nội dung normal.v1.json').click()
  const file = await page.getByLabel('Nội dung normal.v1.json').inputValue()

  let submissions = 0
  page.on('request', (sent) => {
    if (sent.method() === 'POST' && new URL(sent.url()).pathname === '/__test/backlog/tickets') {
      submissions++
    }
  })
  await create.evaluate((button: HTMLButtonElement) => {
    button.click()
    button.click()
  })
  const link = page.getByRole('link', { name: /^QA-\d+$/ })
  await expect(link).toBeVisible()
  await expect(create).toBeDisabled()
  expect(submissions).toBe(1)
  const response = await request.get((await link.getAttribute('href'))!)
  expect(response.ok()).toBe(true)
  expect(await response.json()).toEqual({
    project: 'QA',
    title: 'Không tải lại danh sách',
    description: preview,
    attachment: { name: 'normal.v1.json', text: file },
  })
})
