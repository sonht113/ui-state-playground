import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type APIRequestContext, expect, type Page, test } from '@playwright/test'
import { callTool, connectClient, pair, readPairingCode, startWithPanelOpen } from './helpers.ts'
import { PILOT } from './targets.ts'

const { onUrl: ON, offUrl: OFF } = PILOT
const row = (page: Page, name: string) => page.getByRole('row', { name })
const realRequests = async (request: APIRequestContext, url: string) =>
  (await (await request.get(`${url}/__test/counter`)).json()).apiRequests

async function openWith(page: Page, url: string, lab: Record<string, boolean>) {
  await page.addInitScript((value) => {
    sessionStorage.setItem('pilot:lab', value)
  }, JSON.stringify(lab))
  await page.goto(url)
}

// Answers DELETE with these statuses in turn, then lets requests through.
async function failDeletes(page: Page, ...statuses: number[]) {
  const seen: number[] = []
  await page.route('**/api/users/*', async (route) => {
    if (route.request().method() !== 'DELETE') return route.fallback()
    const status = statuses.shift()
    seen.push(status ?? 204)
    return status ? route.fulfill({ status, json: {} }) : route.fallback()
  })
  return seen
}

test.beforeEach(async ({ context, request }) => {
  await startWithPanelOpen(context)
  await request.post(`${ON}/__test/reset`)
  await request.post(`${OFF}/__test/reset`)
})

test.describe('không có Playground', () => {
  test('tổng quan, tìm kiếm, lọc, phân trang và chi tiết', async ({ page }) => {
    await page.goto(OFF)
    await expect(page.getByRole('region', { name: 'Thành viên' })).toContainText('36 người')
    await expect(page.getByRole('region', { name: 'Vai trò' })).toContainText('admin: 6')
    await expect(page.getByRole('region', { name: 'Hoạt động' })).toContainText('Hà Thử 36')

    await page.getByRole('link', { name: 'Thành viên' }).click()
    await expect(page.getByTestId('total')).toHaveText('36 thành viên')
    await page.getByRole('button', { name: 'Trang sau' }).click()
    await expect(row(page, 'Giang Thử 11')).toBeVisible()
    await page.getByLabel('Vai trò').selectOption('admin')
    await expect(page.getByTestId('total')).toHaveText('6 thành viên')
    await page.getByLabel('Tìm theo tên').fill('thử 12')
    await expect(page.getByTestId('total')).toHaveText('1 thành viên')
    await page.getByRole('link', { name: 'Hà Thử 12' }).click()
    await expect(page.getByText('user12@test.example')).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Hà Thử 12' })).toBeVisible()
  })

  test('403 khi xóa owner thì dòng hiện lại', async ({ page }) => {
    await page.goto(`${OFF}/users`)
    await page.getByRole('button', { name: 'Xóa An Thử 01' }).click()
    await expect(page.getByRole('alert')).toContainText('không có quyền')
    await expect(row(page, 'An Thử 01')).toBeVisible()
  })

  test('bản đúng: 500 thì dòng hiện lại, thử lại 204 thì mất', async ({ page }) => {
    const seen = await failDeletes(page, 500)
    await page.goto(`${OFF}/users`)
    await page.getByRole('button', { name: 'Xóa Bình Thử 02' }).click()
    await expect(page.getByRole('alert')).toContainText('HTTP 500')
    await expect(row(page, 'Bình Thử 02')).toBeVisible()
    await page.getByRole('button', { name: 'Thử lại' }).click()
    await expect(page.getByTestId('total')).toHaveText('35 thành viên')
    await expect(row(page, 'Bình Thử 02')).toHaveCount(0)
    expect(seen).toEqual([500, 204])
  })

  test('bản lỗi: 500 nhưng dòng vẫn biến mất', async ({ page }) => {
    await failDeletes(page, 500)
    await openWith(page, `${OFF}/users`, { brokenDelete: true })
    await page.getByRole('button', { name: 'Xóa Bình Thử 02' }).click()
    await expect(page.getByRole('alert')).toContainText('HTTP 500')
    await expect(row(page, 'Bình Thử 02')).toHaveCount(0)
    await page.reload()
    await expect(row(page, 'Bình Thử 02')).toBeVisible()
  })

  test('app tự gọi lại thì lượt 500 bị dùng mất, người dùng không thấy lỗi', async ({ page }) => {
    const seen = await failDeletes(page, 500)
    await openWith(page, `${OFF}/users`, { retryDelete: true })
    await page.getByRole('button', { name: 'Xóa Bình Thử 02' }).click()
    await expect.poll(() => seen).toEqual([500, 204])
    await expect(page.getByTestId('total')).toHaveText('35 thành viên')
    await expect(page.getByRole('alert')).toHaveCount(0)
  })
})

test.describe('có Playground', () => {
  test('đổi kịch bản khi đang lọc, bỏ cache cũ, không lọt request thật', async ({
    page,
    request,
  }) => {
    const client = await connectClient(PILOT)
    try {
      await page.goto(`${ON}/users`)
      await expect(page.getByTestId('total')).toHaveText('2 thành viên')
      await page.getByLabel('Tìm theo tên').fill('lan')
      await expect(page.getByTestId('total')).toHaveText('1 thành viên')

      await pair(page, await readPairingCode(PILOT))
      await expect(page.getByTestId('connection')).toHaveText('Đã ghép với Claude')
      await callTool(client, 'apply_scenario', { preset: 'empty' })
      await page.getByRole('button', { name: 'Xác nhận' }).click()
      await expect(page.getByTestId('proposal')).toHaveText('đã áp dụng')
      await expect(page.getByTestId('total')).toHaveText('0 thành viên')
      expect((await callTool(client, 'get_scenario_state')).proposal.status).toBe('applied')
      // The unfiltered page was cached with two people before the switch.
      await page.getByLabel('Tìm theo tên').fill('')
      await expect(page.getByTestId('total')).toHaveText('0 thành viên')
      expect(await realRequests(request, ON)).toBe(0)
    } finally {
      await client.close()
    }
  })

  test('đang tải dữ liệu mới thì không từ chối hay đề xuất chồng được', async ({ page }) => {
    const client = await connectClient(PILOT)
    const status = async () => (await callTool(client, 'get_scenario_state')).proposal?.status
    // Holds API requests until release() is called in the page.
    const holdRequests = () =>
      page.evaluate(() => {
        const { fetch } = window
        const held = new Promise<void>((resolve) => Object.assign(window, { release: resolve }))
        window.fetch = async (...args) => {
          if (String(args[0]).startsWith('/api/')) await held
          return fetch(...args)
        }
      })
    const release = () => page.evaluate(() => (window as unknown as { release(): void }).release())
    try {
      await page.goto(`${ON}/users`)
      await expect(page.getByTestId('total')).toHaveText('2 thành viên')
      await pair(page, await readPairingCode(PILOT))
      await expect(page.getByTestId('connection')).toHaveText('Đã ghép với Claude')

      await callTool(client, 'apply_scenario', { preset: 'empty' })
      await holdRequests()
      await page.getByRole('button', { name: 'Xác nhận' }).click()
      await expect(page.getByTestId('proposal')).toHaveText('đang áp dụng…')
      await expect(page.getByRole('button', { name: 'Từ chối' })).toHaveCount(0)
      expect(await status()).toBe('applying')
      expect((await callTool(client, 'apply_scenario', { preset: 'normal' })).status).toBe('busy')
      await release()
      await expect(page.getByTestId('proposal')).toHaveText('đã áp dụng')
      expect(await status()).toBe('applied')

      // Disconnecting does not undo an approved change, so it must not read as cancelled.
      await callTool(client, 'apply_scenario', { preset: 'normal' })
      await holdRequests()
      await page.getByRole('button', { name: 'Xác nhận' }).click()
      await page.getByRole('button', { name: 'Ngắt kết nối' }).click()
      await expect(page.getByTestId('connection')).toHaveText('Chưa ghép.')
      await expect(page.getByTestId('proposal')).toHaveText('đang áp dụng…')
      await release()
      await expect(page.getByTestId('proposal')).toHaveText('đã áp dụng')
      await expect(page.getByTestId('total')).toHaveText('2 thành viên')
    } finally {
      await client.close()
    }
  })

  test('màn hình không dùng API đó thì nói rõ là chưa thấy thay đổi', async ({ page }) => {
    const client = await connectClient(PILOT)
    try {
      await page.goto(`${ON}/khong-co-trang-nay`)
      await pair(page, await readPairingCode(PILOT))
      await expect(page.getByTestId('connection')).toHaveText('Đã ghép với Claude')
      await callTool(client, 'apply_scenario', { preset: 'empty' })
      await page.getByRole('button', { name: 'Xác nhận' }).click()
      await expect(page.getByTestId('proposal')).toContainText('màn hình này không dùng')
      expect((await callTool(client, 'get_scenario_state')).proposal.status).toBe('applied_unused')
      await page.getByRole('link', { name: 'Thành viên' }).click()
      await expect(page.getByTestId('total')).toHaveText('0 thành viên')
    } finally {
      await client.close()
    }
  })

  const choose = (page: Page, name: string) => page.getByLabel('Kịch bản').selectOption(name)
  const statusOf = (page: Page, method: string, path: string) =>
    page.evaluate(
      async ([method, path]) => {
        const response = await fetch(path as string, { method })
        return [response.status, (await response.json()).code]
      },
      [method, path],
    )

  test('mọi màn hình dùng chung dữ liệu giả, xóa xong thì mất ở tất cả', async ({
    page,
    request,
  }) => {
    await page.goto(ON)
    await expect(page.getByRole('region', { name: 'Thành viên' })).toContainText('2 người')
    await expect(page.getByRole('region', { name: 'Hoạt động' })).toContainText('Lan Hương')

    await choose(page, 'Xóa Lan Hương lỗi một lần rồi thành công')
    await page.getByRole('link', { name: 'Thành viên' }).click()
    // The panel is long enough here to cover the delete buttons.
    await page.getByRole('button', { name: 'Sang trái' }).click()
    await page.getByRole('button', { name: 'Xóa Lan Hương' }).click()
    await expect(page.getByRole('alert')).toContainText('HTTP 500')
    await expect(row(page, 'Lan Hương')).toBeVisible()
    await page.getByRole('button', { name: 'Thử lại' }).click()
    await expect(page.getByTestId('total')).toHaveText('1 thành viên')

    await page.getByRole('link', { name: 'Tổng quan' }).click()
    await expect(page.getByRole('region', { name: 'Thành viên' })).toContainText('1 người')
    await expect(page.getByRole('region', { name: 'Hoạt động' })).not.toContainText('Lan Hương')
    expect(await statusOf(page, 'GET', '/api/users/42')).toEqual([404, 'NOT_FOUND'])

    await page.getByRole('button', { name: 'Chạy lại' }).click()
    await expect(page.getByRole('region', { name: 'Thành viên' })).toContainText('2 người')
    expect(await realRequests(request, ON)).toBe(0)
  })

  test('không có quyền xóa thì dòng hiện lại', async ({ page, request }) => {
    await page.goto(`${ON}/users`)
    await choose(page, 'Không có quyền xóa')
    await page.getByRole('button', { name: 'Xóa Lan Hương' }).click()
    await expect(page.getByRole('alert')).toContainText('không có quyền')
    await expect(row(page, 'Lan Hương')).toBeVisible()
    expect(await realRequests(request, ON)).toBe(0)
  })

  test('đổi kịch bản khi đang tải chậm: hết loading ngay, dữ liệu cũ không quay lại', async ({
    page,
  }) => {
    await page.goto(`${ON}/users`)
    await expect(page.getByTestId('total')).toHaveText('2 thành viên')
    await choose(page, 'Tải chậm 3 giây')
    await expect(page.getByText('Đang tải…')).toBeVisible()
    await choose(page, 'Danh sách rỗng')
    await expect(page.getByTestId('total')).toHaveText('0 thành viên', { timeout: 1500 })
    // Longer than the delay of the scenario that was left.
    await page.waitForTimeout(3300)
    await expect(page.getByTestId('total')).toHaveText('0 thành viên')
    await expect(page.getByTestId('preset')).toHaveText('empty')
  })

  test('request ngoài kịch bản bị chặn, file ngoài /api/ vẫn tải được', async ({
    page,
    request,
  }) => {
    await page.goto(`${ON}/users`)
    await expect(page.getByTestId('total')).toHaveText('2 thành viên')
    for (const [method, path] of [
      ['PUT', '/api/users'],
      ['GET', '/api/usersss'],
      ['GET', '/api/'],
      ['POST', '/api/users/42'],
      ['DELETE', '/api/users/999'],
    ] as const) {
      expect(await statusOf(page, method, path)).toEqual([501, 'MOCK_UNHANDLED'])
    }
    expect(await page.evaluate(async () => (await fetch('/pilot-sw.js')).status)).toBe(200)
    expect(await realRequests(request, ON)).toBe(0)
  })

  test('không lọt request thật sau khi Chrome tắt worker hoặc tải lại bỏ qua cache', async ({
    page,
    context,
    request,
  }) => {
    await page.goto(`${ON}/users`)
    await expect(page.getByTestId('total')).toHaveText('2 thành viên')
    const cdp = await context.newCDPSession(page)
    await cdp.send('ServiceWorker.enable')
    await cdp.send('ServiceWorker.stopAllWorkers')
    await page.getByLabel('Tìm theo tên').fill('lan')
    await expect(page.getByTestId('total')).toHaveText('1 thành viên')
    expect(await realRequests(request, ON)).toBe(0)

    // Leaves the page without a worker, so it has to reload itself once.
    await cdp.send('Page.reload', { ignoreCache: true })
    await expect(page.getByTestId('total')).toHaveText('1 thành viên')
    await expect(page.getByLabel('Playground')).toHaveCount(1)
    expect(await realRequests(request, ON)).toBe(0)
  })

  test('app đăng ký worker muộn thì bị chặn, trừ worker cho đường dẫn khác', async ({
    page,
    request,
  }) => {
    await page.goto(`${ON}/users`)
    await expect(page.getByTestId('total')).toHaveText('2 thành viên')
    const register = (scope: string) =>
      page.evaluate(
        (scope) =>
          navigator.serviceWorker.register('/pilot-sw.js', { scope }).then(
            () => 'ok',
            (error) => String(error),
          ),
        scope,
      )
    expect(await register('/')).toContain('không cho đăng ký /pilot-sw.js')
    await expect(page.getByLabel('Playground')).toContainText('Đã chặn app đăng ký')
    // Does not cover this page, for example a push worker.
    expect(await register('/push/')).toBe('ok')
    await page.getByLabel('Tìm theo tên').fill('lan')
    await expect(page.getByTestId('total')).toHaveText('1 thành viên')
    expect(await realRequests(request, ON)).toBe(0)
  })

  for (const [how, leave] of [
    ['đóng tab', (page: Page) => page.close()],
    ['tải lại', (page: Page) => page.reload()],
    ['mở trang khác', (page: Page) => page.goto('about:blank')],
    [
      'tải lại sau khi Chrome tắt worker',
      async (page: Page) => {
        const cdp = await page.context().newCDPSession(page)
        await cdp.send('ServiceWorker.enable')
        await cdp.send('ServiceWorker.stopAllWorkers')
        await page.reload()
      },
    ],
  ] as const) {
    test(`${how} khi app đang gửi: không lọt request thật`, async ({ context, request }) => {
      const page = await context.newPage()
      await page.goto(`${ON}/users`)
      await expect(page.getByTestId('total')).toHaveText('2 thành viên')
      await page.evaluate(() => {
        setInterval(() => fetch('/api/users/42', { method: 'DELETE' }).catch(() => {}), 3)
        // Apps also send on purpose at this moment, for example to save a draft.
        addEventListener('pagehide', () => {
          navigator.sendBeacon('/api/users', 'bye')
          fetch('/api/users/7', { method: 'DELETE', keepalive: true }).catch(() => {})
          const xhr = new XMLHttpRequest()
          xhr.open('PUT', '/api/users')
          xhr.send()
        })
      })
      await leave(page)
      // The tab without the mock still reaches the server, and gives the others time to arrive.
      const real = await context.newPage()
      await openWith(real, `${ON}/users`, { mockOff: true })
      await expect(real.getByTestId('total')).toHaveText('36 thành viên')
      await real.waitForTimeout(500)
      expect(await realRequests(request, ON)).toBe(1)
    })
  }

  test('tab khác thay worker: ngừng gửi trước khi worker mới vào, rồi tải lại', async ({
    page,
    context,
    request,
  }) => {
    // Added before Playground listens, so this sees the page as the new worker finds it.
    await page.addInitScript(() => {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        const next = navigator.serviceWorker.controller?.scriptURL ?? ''
        if (next.endsWith('/pilot-sw.js')) console.log(`silent: ${document.documentElement.inert}`)
      })
    })
    const seen: string[] = []
    page.on('console', (message) => {
      if (message.text().startsWith('silent: ')) seen.push(message.text())
    })
    await page.goto(`${ON}/users`)
    await expect(page.getByTestId('total')).toHaveText('2 thành viên')
    await choose(page, 'Danh sách rỗng')
    await expect(page.getByTestId('total')).toHaveText('0 thành viên')

    // The app keeps sending the whole time, also while the workers change places.
    await page.evaluate(() => {
      setInterval(() => {
        fetch('/api/users', { method: 'PUT' }).catch(() => {})
        const xhr = new XMLHttpRequest()
        xhr.open('PUT', '/api/users')
        xhr.send()
      }, 20)
    })
    let reloads = 0
    page.on('request', (sent) => {
      if (sent.isNavigationRequest()) reloads++
    })
    const other = await context.newPage()
    await openWith(other, `${ON}/khong-co-trang-nay`, { mockOff: true, ownWorker: true })
    await expect.poll(() => reloads, { timeout: 10_000 }).toBe(1)
    expect(seen).not.toContain('silent: false')
    // Where the page lands is not checked. With Playwright attached to the workers, Chrome may
    // keep the reload waiting for 20 seconds or more. Without it that was not seen in 49 runs.
    await other.waitForTimeout(1000)
    expect(await realRequests(request, ON)).toBe(0)
  })

  test('app có service worker riêng thì dừng, tắt đi thì chạy lại', async ({ page, request }) => {
    await page.goto(`${ON}/users`)
    await expect(page.getByTestId('total')).toHaveText('2 thành viên')

    await page.getByLabel('App có sẵn service worker riêng').click()
    await expect(page.getByRole('alert')).toContainText('/pilot-sw.js')
    // It may still be waiting for the previous mock worker to let go, but it must be kept.
    const workers = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration()
      return [registration?.installing, registration?.waiting, registration?.active].map(
        (worker) => worker?.scriptURL,
      )
    })
    expect(workers).toContain(`${ON}/pilot-sw.js`)

    await page.getByLabel('App có sẵn service worker riêng').click()
    await expect(page.getByTestId('total')).toHaveText('2 thành viên')
    expect(await realRequests(request, ON)).toBe(0)
  })
})

test('build không có cờ thì không chứa mock hay bridge', () => {
  const files = readdirSync('apps/pilot/dist', { recursive: true, withFileTypes: true }).filter(
    (file) => file.isFile(),
  )
  expect(files.length).toBeGreaterThan(1)
  for (const file of files) {
    expect(file.name).not.toBe('mockServiceWorker.js')
    expect(readFileSync(join(file.parentPath, file.name), 'utf8')).not.toMatch(
      /4319|mockServiceWorker|Lan Hương|Tạo người dùng giả|田/,
    )
  }
})
