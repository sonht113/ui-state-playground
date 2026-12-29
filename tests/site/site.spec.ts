import { expect, type Page, test } from '@playwright/test'

/** Collects what a visitor would never see but should not happen. */
function watch(page: Page) {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('response', (response) => {
    // The demo answers with errors on purpose, under /api/.
    const { pathname } = new URL(response.url())
    if (response.status() >= 400 && !pathname.startsWith('/api/')) {
      problems.push(`${response.status()} ${pathname}`)
    }
  })
  return problems
}

test('trang chủ: demo chạy thật trong khung, mọi kịch bản đúng như tên', async ({ page }) => {
  const problems = watch(page)
  await page.goto('./')
  await page.locator('.window').scrollIntoViewIfNeeded()
  const demo = page.frameLocator('iframe')
  const run = (id: string) => demo.locator(`[data-scenario="${id}"]`).click()
  const cancel = demo.getByRole('button', { name: 'Hủy đơn', exact: true })
  await expect(demo.getByText('3 đơn')).toBeVisible()

  await run('empty')
  await expect(demo.getByText('Chưa có đơn hàng nào')).toBeVisible()
  await run('slow')
  await expect(demo.getByLabel('Đang tải đơn hàng')).toBeVisible()
  await run('cancel-retry')
  await cancel.first().click()
  await expect(demo.getByRole('alert')).toContainText('HTTP 500')
  await demo.getByRole('button', { name: 'Thử lại', exact: true }).click()
  await expect(demo.getByText('2 đơn')).toBeVisible()
  await run('cancel-forbidden')
  await expect(demo.getByText('3 đơn')).toBeVisible()
  await cancel.last().click()
  await expect(demo.getByRole('alert')).toContainText('không có quyền')
  await demo.getByRole('button', { name: 'Tạo kịch bản' }).click()
  await demo.getByRole('button', { name: 'Lỗi server 500' }).click()
  await expect(demo.getByText('Không tải được đơn hàng')).toBeVisible()
  expect(problems).toEqual([])
})

test('mọi trang mở được, link trong trang tới đúng chỗ', async ({ page }) => {
  const problems = watch(page)
  await page.goto('guide/gioi-thieu')
  const links = page.locator('.VPSidebar a')
  const pages = await links.evaluateAll((all) =>
    all.map((link) => (link as HTMLAnchorElement).href),
  )
  expect(pages).toHaveLength(8)
  for (const url of pages) {
    await page.goto(url)
    await expect(page.locator('.vp-doc h1')).toBeVisible()
    // VitePress checks pages when it builds, but not the part after #.
    const targets = await page
      .locator('.vp-doc a[href*="#"]')
      .evaluateAll((all) => all.map((link) => (link as HTMLAnchorElement).href))
    for (const target of new Set(targets)) {
      const { pathname, hash } = new URL(target)
      const html = await (await page.request.get(pathname)).text()
      // Not toContain, which would print the whole page.
      expect(html.includes(`id="${hash.slice(1)}"`), target).toBe(true)
    }
    await expect
      .poll(() =>
        page
          .locator('.vp-doc img')
          .evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)),
      )
      .toBe(true)
  }
  expect(problems).toEqual([])
})

for (const words of ['ghép tab', 'ghep tab']) {
  test(`tìm "${words}" ra trang Claude`, async ({ page }) => {
    await page.goto('guide/bat-dau')
    await page.getByRole('button', { name: 'Tìm kiếm' }).click()
    await page.getByRole('searchbox').fill(words)
    await page.getByRole('option', { name: 'Dùng với Claude' }).first().click()
    await expect(page).toHaveURL(/guide\/claude/)
  })
}

test('điện thoại: không tràn ngang, demo thu gọn mà vẫn mở được', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 })
  for (const path of ['./', 'guide/bat-dau', 'guide/cau-hinh']) {
    await page.goto(path)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow, path).toBe(0)
  }
  await page.goto('./')
  await page.locator('.window').scrollIntoViewIfNeeded()
  const demo = page.frameLocator('iframe')
  await demo.getByRole('button', { name: 'Dữ liệu giả' }).click()
  await demo.locator('[data-scenario="empty"]').click()
  await demo.getByRole('button', { name: 'Thu gọn' }).click()
  await expect(demo.getByText('Chưa có đơn hàng nào')).toBeVisible()
})
