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

test('trang chủ: demo chạy thật trong khung, đổi kịch bản thì app đổi theo', async ({ page }) => {
  const problems = watch(page)
  await page.goto('./')
  await page.locator('.window').scrollIntoViewIfNeeded()
  const demo = page.frameLocator('iframe')
  const run = (id: string) => demo.locator(`[data-scenario="${id}"]`).click()
  const open = (name: string) => demo.getByRole('link', { name, exact: true }).click()
  // The demo is only loaded once it is in view, which takes a while on a busy machine.
  await expect(demo.getByText('Doanh thu 14 ngày')).toBeVisible({ timeout: 15_000 })

  await run('sales-down')
  await expect(demo.getByText('Không tải được doanh thu')).toBeVisible()
  await expect(demo.getByText('Nguyễn Minh Anh')).toBeVisible()
  await demo.getByRole('button', { name: 'Tải lại', exact: true }).click()
  await expect(demo.getByText('Doanh thu 14 ngày')).toBeVisible()

  await open('Đơn hàng')
  await expect(page.getByText('goc-may.test/orders')).toBeVisible()
  await run('new-shop')
  await expect(demo.getByText('Chưa có đơn hàng nào')).toBeVisible()
  await run('slow')
  await expect(demo.getByLabel('Đang tải đơn hàng')).toBeVisible()
  await demo.getByRole('button', { name: 'Tạo kịch bản' }).click()
  await demo.getByRole('button', { name: 'Lỗi server 500' }).click()
  await expect(demo.getByText('Máy chủ báo lỗi 500.')).toBeVisible()
  await demo.getByRole('button', { name: 'Tạo kịch bản' }).click()
  await demo.getByRole('button', { name: 'Mất mạng' }).first().click()
  await expect(demo.getByText('Hãy kiểm tra kết nối mạng.')).toBeVisible()

  // The test cases that come with the demo.
  await demo.getByRole('button', { name: 'Test case' }).click()
  await demo.locator('[data-case="tc-04"]').click()
  await expect(demo.getByText(/^Công ty Trách nhiệm hữu hạn/)).toBeVisible()
  await expect(demo.getByText('1 đến 3 trong 3 đơn')).toBeVisible()
  expect(problems).toEqual([])
})

/** Opens the demo by itself and waits for its first data. */
async function openDemo(page: Page, route: string) {
  const problems = watch(page)
  await page.goto(`demo/index.html#${route}`)
  await expect(page.locator('.panel .latest .tag')).toHaveText('200')
  return {
    problems,
    run: (id: string) => page.locator(`[data-scenario="${id}"]`).click(),
    press: (name: string) => page.getByRole('button', { name, exact: true }).click(),
    alert: page.getByRole('alert'),
  }
}

test('demo, cả app: nhân viên chỉ được xem, phiên đăng nhập hết hạn', async ({ page }) => {
  const { problems, run, press } = await openDemo(page, '/products')
  const add = page.getByRole('button', { name: 'Thêm sản phẩm', exact: true })
  await expect(add).toBeVisible()
  await run('helper')
  await expect(page.getByText('Phạm Gia Huy')).toBeVisible()
  await expect(add).toBeHidden()
  await expect(page.getByRole('button', { name: 'Xóa Tai nghe có mic' })).toBeHidden()
  await page.getByRole('link', { name: 'Tổng quan' }).click()
  await expect(page.getByText('Bạn không có quyền xem doanh thu')).toBeVisible()
  await run('expired')
  await expect(page.getByText('Phiên đăng nhập đã hết')).toBeVisible()
  await press('Đăng nhập lại')
  await expect(page.getByText('Doanh thu 14 ngày')).toBeVisible()
  expect(problems).toEqual([])
})

test('demo, đơn hàng: xác nhận, hủy, và khi máy chủ từ chối', async ({ page }) => {
  const { problems, run, press, alert } = await openDemo(page, '/orders')
  await page.getByRole('link', { name: /Nguyễn Minh Anh.*#1084/ }).click()
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toHaveText('Đơn #1084 Chờ xác nhận')
  await run('update-retry')
  await press('Xác nhận đơn')
  await expect(alert).toContainText('Máy chủ báo lỗi 500.')
  await expect(title).toContainText('Chờ xác nhận')
  await press('Thử lại')
  await expect(title).toContainText('Đang giao')
  await expect(page.getByText('Đã xác nhận, giao cho đơn vị vận chuyển')).toBeVisible()

  await run('conflict')
  await press('Xác nhận đơn')
  await expect(alert).toContainText('Phạm Gia Huy vừa sửa đơn này.')
  await press('Tải bản mới')
  await expect(alert).toBeHidden()

  await run('normal')
  await press('Hủy đơn')
  await page.getByLabel('Hết hàng').check()
  await press('Hủy đơn này')
  await expect(title).toContainText('Đã hủy')
  await expect(page.getByText('Đã hủy đơn: Hết hàng')).toBeVisible()
  // The other screens know about it.
  await page.getByRole('link', { name: 'Tổng quan' }).click()
  await expect(page.getByText('Đơn chờ xác nhận 5')).toBeVisible()
  expect(problems).toEqual([])
})

test('demo, danh sách đơn: chỉ trang 2 lỗi, chỉ lúc tìm kiếm mới chậm', async ({ page }) => {
  const { problems, run, press, alert } = await openDemo(page, '/orders')
  const shown = page.locator('.pager span')
  await run('page-fails')
  await expect(shown).toHaveText('1 đến 8 trong 84 đơn')
  await press('Trang sau')
  await expect(alert).toContainText('Không tải được đơn hàng')
  await press('Tải lại')
  await expect(shown).toHaveText('9 đến 16 trong 84 đơn')

  await run('search-slow')
  await press('Trang trước')
  await expect(shown).toHaveText('1 đến 8 trong 84 đơn', { timeout: 2000 })
  await page.getByLabel('Tìm đơn hàng').fill('lan')
  await expect(page.locator('.rows')).toHaveAttribute('aria-busy', 'true')
  await expect(shown).toHaveText('1 đến 8 trong 12 đơn')
  expect(problems).toEqual([])
})

test('demo, tạo đơn: hết hàng lúc gửi thì giữ nguyên form, sửa lại là được', async ({ page }) => {
  const { problems, run, press, alert } = await openDemo(page, '/orders/new')
  await page.getByLabel('Người mua').selectOption({ label: 'Trần Lan Hương, 0900 000 101' })
  await page.getByLabel('Thêm sản phẩm').selectOption('3')
  await press('Thêm Màn hình 27 inch')
  const code = page.getByRole('textbox', { name: 'Mã giảm giá' })
  await code.fill('sai')
  await press('Áp dụng')
  await expect(alert).toHaveText('Không có mã này. Kiểm tra lại chữ và số.')
  await code.fill('gocmay10')
  await press('Áp dụng')
  await expect(page.getByText('Giảm 10%')).toBeVisible()

  await run('sold-out')
  await press('Tạo đơn')
  await expect(alert).toHaveText('Vừa có người mua, chỉ còn 1 cái.')
  await press('Bớt Màn hình 27 inch')
  await press('Tạo đơn')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Đơn #1085')
  await expect(page.getByText('4.941.000')).toBeVisible()
  // One of six was sold.
  await page.getByRole('link', { name: 'Sản phẩm' }).click()
  await expect(page.getByLabel('Tồn kho Màn hình 27 inch')).toHaveText('5')
  expect(problems).toEqual([])
})

test('demo, sản phẩm: lưu hỏng thì số quay về, lỗi hiện đúng ô, không xóa được', async ({
  page,
}) => {
  const { problems, run, press, alert } = await openDemo(page, '/products')
  const stock = page.getByLabel('Tồn kho Tai nghe có mic')
  await press('Thêm một Tai nghe có mic')
  await expect(stock).toHaveText('33')
  await run('stock-fails')
  await expect(stock).toHaveText('32')
  await press('Thêm một Tai nghe có mic')
  await expect(page.getByText('Chưa lưu được tồn kho của Tai nghe có mic.')).toBeVisible()
  await expect(stock).toHaveText('32')

  await run('sku-taken')
  await press('Thêm sản phẩm')
  await page.getByLabel('Tên', { exact: true }).fill('Ghế công thái học')
  await page.getByLabel('Mã sản phẩm').fill('GH-01')
  await page.getByLabel('Giá bán').fill('3990000')
  await press('Lưu')
  await expect(alert).toHaveText('Mã này đã có ở sản phẩm khác.')
  await press('Lưu')
  await expect(page.getByText('GH-01')).toBeVisible()

  await run('in-use')
  await press('Xóa Tai nghe có mic')
  await press('Xóa sản phẩm')
  await expect(alert).toContainText('Còn 3 đơn chưa giao có sản phẩm này.')
  await press('Giữ lại')
  await expect(stock).toBeVisible()
  expect(problems).toEqual([])
})

test('demo, khách hàng: trang sau bị lỗi thì trang trước vẫn còn', async ({ page }) => {
  const { problems, run, press, alert } = await openDemo(page, '/customers')
  const rows = page.locator('.customers li')
  await run('more-fails')
  await expect(rows).toHaveCount(12)
  await press('Xem thêm 12 khách')
  await expect(alert).toContainText('Chưa tải thêm khách được.')
  await expect(rows).toHaveCount(12)
  await press('Thử lại')
  await expect(rows).toHaveCount(24)
  // A bug report says where it happened, also when the address is behind a #.
  await press('Chia sẻ')
  await expect(page.getByLabel('Màn hình', { exact: true })).toHaveValue(/#\/customers$/)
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
  await expect(demo.getByText('Doanh thu 14 ngày')).toBeVisible({ timeout: 15_000 })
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
  await demo.locator('[data-scenario="new-shop"]').click()
  await demo.getByRole('button', { name: 'Thu gọn' }).click()
  await expect(demo.getByText('Không có đơn nào đang chờ')).toBeVisible()
})

test('tắt dữ liệu giả trong demo thì nói rõ là không có API thật, bật lại được', async ({
  page,
}) => {
  await page.goto('demo/index.html')
  await expect(page.getByText('Doanh thu 14 ngày')).toBeVisible()
  const power = page.getByRole('switch', { name: 'Dữ liệu giả' })
  await power.click()
  await expect(page.getByText('Demo này không có API thật')).toBeVisible()
  await power.click()
  await expect(page.getByText('Doanh thu 14 ngày')).toBeVisible()
})
