import { expect, test, type Page } from '@playwright/test'
import core from '../../packages/playground/package.json' with { type: 'json' }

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
  // The demo is only loaded once it is in view, which takes a while on a busy machine.
  await expect(demo.getByText('3 đơn')).toBeVisible({ timeout: 15_000 })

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
  await demo.getByRole('button', { name: 'Tạo kịch bản' }).click()
  await demo.getByRole('button', { name: 'Mất mạng' }).click()
  await expect(demo.getByText('Hãy kiểm tra kết nối mạng.')).toBeVisible()

  // The test cases that come with the demo.
  await demo.getByRole('button', { name: 'Test case' }).click()
  await demo.locator('[data-case="tc-04"]').click()
  await expect(demo.getByText('3 đơn')).toBeVisible()
  await cancel.first().click()
  await expect(demo.getByRole('alert')).toContainText('không có quyền')
  await demo.locator('[data-case="tc-03"]').click()
  await expect(demo.getByText(/^Công ty Trách nhiệm hữu hạn/)).toBeVisible()
  expect(problems).toEqual([])
})

test('đầu trang: bấm kịch bản thì app mô phỏng đổi theo', async ({ page }) => {
  const problems = watch(page)
  await page.goto('./')
  const hero = page.locator('.play')
  const pick = (name: string) => hero.getByRole('button', { name }).click()
  const orders = hero.getByRole('listitem')
  await pick('Chưa có đơn nào')
  await expect(hero.getByText('Chưa có đơn hàng nào')).toBeVisible()
  await pick('Lỗi rồi thử lại được')
  await expect(hero.getByText('Không tải được đơn hàng')).toBeVisible()
  await hero.getByRole('button', { name: 'Tải lại' }).click()
  await expect(orders).toHaveCount(3)
  await pick('Mạng chậm')
  await expect(hero.getByRole('img', { name: 'Đang tải' })).toBeVisible()
  await expect(orders).toHaveCount(3)
  await pick('Không có quyền')
  await expect(hero.getByText('Bạn không có quyền xem')).toBeVisible()
  expect(problems).toEqual([])
})

test('nút đổi nền sáng tối đổi cả demo bên trong', async ({ page }) => {
  await page.goto('./')
  await page.locator('.window').scrollIntoViewIfNeeded()
  const demo = page.frameLocator('iframe')
  // The colours themselves, because the build rewrites how they are chosen.
  const isDark = (selector: string) =>
    demo.locator(selector).evaluate((node) => {
      const [red = 0] = getComputedStyle(node).backgroundColor.match(/\d+/g) ?? []
      return Number(red) < 128
    })
  await expect(demo.getByText('3 đơn')).toBeVisible({ timeout: 15_000 })
  await expect.poll(() => isDark('.panel')).toBe(false)
  expect(await isDark('html')).toBe(false)
  await page.getByRole('switch', { name: 'Chuyển sang giao diện tối' }).click()
  await expect.poll(() => isDark('.panel')).toBe(true)
  expect(await isDark('html')).toBe(true)
})

test('trang giới thiệu ghi đúng phiên bản của package', async ({ page }) => {
  await page.goto('guide/gioi-thieu')
  await expect(page.locator('.warning')).toContainText(`Bản mới nhất là ${core.version}.`)
})

test('nhật ký thay đổi có bản mới nhất, không có mục nào trống', async ({ page }) => {
  await page.goto('guide/nhat-ky-thay-doi')
  await expect(page.locator('.vp-doc h2', { hasText: `${core.version} - ` })).toHaveCount(1)
  await expect(page.locator('.vp-doc h2 + h2')).toHaveCount(0)
})

test('mọi trang mở được, link trong trang tới đúng chỗ', async ({ page }) => {
  // It opens every page of the guide.
  test.slow()
  const problems = watch(page)
  await page.goto('guide/gioi-thieu')
  const links = page.locator('.VPSidebar a')
  const pages = await links.evaluateAll((all) =>
    all.map((link) => (link as HTMLAnchorElement).href),
  )
  expect(pages).toHaveLength(11)
  /** Many links lead to the same page. */
  const read = new Map<string, string>()
  for (const url of pages) {
    await page.goto(url)
    await expect(page.locator('.vp-doc h1')).toBeVisible()
    // VitePress checks pages when it builds, but not the part after #.
    const targets = await page
      .locator('.vp-doc a[href*="#"]')
      .evaluateAll((all) => all.map((link) => (link as HTMLAnchorElement).href))
    for (const target of new Set(targets)) {
      const { pathname, hash } = new URL(target)
      const html = read.get(pathname) ?? (await (await page.request.get(pathname)).text())
      read.set(pathname, html)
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

test('điện thoại và máy tính bảng: không tràn ngang, demo thu gọn mà vẫn mở được', async ({
  page,
}) => {
  for (const path of ['./', 'guide/bat-dau', 'guide/cau-hinh']) {
    await page.goto(path)
    for (const width of [320, 768, 1000, 375]) {
      await page.setViewportSize({ width, height: 740 })
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow, `${path} ${width}px`).toBe(0)
      await expect(page.getByText(`v${core.version}`, { exact: true })).toBeInViewport({ ratio: 1 })
    }
  }
  // At one of the widths above the demo may have started with its panel open, and remembered that.
  await page.evaluate(() => sessionStorage.clear())
  await page.goto('./')
  await page.locator('.window').scrollIntoViewIfNeeded()
  const demo = page.frameLocator('iframe')
  await demo.getByRole('button', { name: 'Dữ liệu giả' }).click()
  await demo.locator('[data-scenario="empty"]').click()
  await demo.getByRole('button', { name: 'Thu gọn' }).click()
  await expect(demo.getByText('Chưa có đơn hàng nào')).toBeVisible()
})

test('tắt dữ liệu giả trong demo thì nói rõ là không có API thật, bật lại được', async ({
  page,
}) => {
  await page.goto('demo/index.html')
  await expect(page.getByText('3 đơn')).toBeVisible()
  const power = page.getByRole('switch', { name: 'Dữ liệu giả' })
  await power.click()
  await expect(page.getByText('Demo này không có API thật')).toBeVisible()
  await power.click()
  await expect(page.getByText('3 đơn')).toBeVisible()
})
