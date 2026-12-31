import { expect, test, type Page } from '@playwright/test'
import {
  callTool,
  connectClient,
  expectRunning,
  openLog,
  openTab,
  pair,
  readPairingCode,
  runScenario,
} from './helpers.ts'
import { PANEL } from './targets.ts'

const { onUrl: ON } = PANEL
const launcher = (page: Page) => page.getByRole('button', { name: 'Dữ liệu giả' })
const panel = (page: Page) => page.getByRole('complementary', { name: 'Playground' })
const focused = (page: Page) =>
  page.evaluate(() => {
    const host = document.activeElement
    const inside = host?.shadowRoot?.activeElement ?? host
    return inside?.getAttribute('aria-label') ?? inside?.textContent?.trim() ?? ''
  })

test('dùng hoàn toàn bằng bàn phím, đóng thì trả focus về nút nổi', async ({
  page,
  browserName,
}) => {
  // Safari skips buttons without the Option key, unless a person changes its settings.
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  await page.goto(`${ON}/users`)
  await expect(page.getByTestId('total')).toHaveText('2 thành viên')
  await expect(panel(page)).toHaveCount(0)

  await launcher(page).focus()
  await page.keyboard.press('Enter')
  await expect(panel(page)).toBeVisible()
  await expect.poll(() => focused(page)).toBe('Thu gọn')
  await page.keyboard.press(`Shift+${tab}`)
  expect(await focused(page)).toBe('Sang trái')
  await page.keyboard.press('Enter')
  await expect.poll(async () => (await panel(page).boundingBox())?.x).toBe(12)
  expect(await focused(page)).toBe('Sang phải')
  await page.keyboard.press(tab)

  // The tabs, making a new one, the file button, the running scenario and what can be done with it.
  const next = async (names: string[]) => {
    for (const name of names) {
      await page.keyboard.press(tab)
      expect(await focused(page)).toMatch(new RegExp(`^${name}`))
    }
  }
  await next(['Kịch bản', 'Test case', 'Nhật ký', 'Claude', 'Tạo kịch bản', 'Nhập file'])
  await next(['Rỗng', 'Chậm 3 giây', 'Mất mạng', 'Lỗi 500', 'Lỗi rồi được', 'Không có quyền'])
  await next(['Thêm, sửa, xóa', 'Bình thường', 'Chạy lại'])
  await page.keyboard.press('Enter')
  await next(['Sửa', 'Chia sẻ', 'Thao tác khác'])
  await page.keyboard.press('Enter')
  await next(['Nhân bản', 'Danh sách rỗng'])
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('total')).toHaveText('0 thành viên')
  expect(await focused(page)).toMatch(/^Danh sách rỗng/)
  await page.keyboard.press('Escape')
  await expect(panel(page)).toHaveCount(0)
  await expect.poll(() => focused(page)).toContain('Dữ liệu giả')

  // Opening again and collapsing with the button behaves the same.
  await page.keyboard.press('Space')
  await page.keyboard.press('Enter')
  await expect.poll(() => focused(page)).toContain('Dữ liệu giả')
})

test('không ảnh hưởng CSS, click và phím tắt của app', async ({ page }) => {
  await page.goto(`${ON}/users`)
  await expect(page.getByTestId('total')).toHaveText('2 thành viên')
  await page.evaluate(() => {
    // Hostile on purpose: rules like these exist in real apps.
    const style = document.createElement('style')
    style.textContent = `div { display: none !important; width: 100vw } #root, #root div { display: block !important }
      button { font-size: 40px !important; text-transform: uppercase } * { letter-spacing: 9px }`
    document.head.append(style)
    Object.assign(window, { keys: [] })
    document.addEventListener('keydown', (event) => {
      ;(window as unknown as { keys: string[] }).keys.push(event.key)
    })
  })
  const look = (selector: string) =>
    page.locator(selector).evaluate((element) => {
      const { fontSize, letterSpacing, textTransform } = getComputedStyle(element)
      return { fontSize, letterSpacing, textTransform }
    })
  const normal = { fontSize: '14px', letterSpacing: 'normal', textTransform: 'none' }
  await expect(launcher(page)).toBeVisible()
  expect(await look('.launcher')).toEqual(normal)

  await launcher(page).click()
  await openTab(page, 'Claude')
  await page.getByLabel('Mã ghép').pressSequentially('/k')
  expect(await page.evaluate(() => (window as unknown as { keys: string[] }).keys)).toEqual([])
  // The panel has its own styles for these, and none of them may reach the app.
  expect(await look('main h1')).toMatchObject({ letterSpacing: '9px' })
  expect((await look('main table')).fontSize).toBe('16px')

  // The same after a click on a button, which Safari does not focus.
  await openTab(page, 'Nhật ký')
  await page.keyboard.press('Escape')
  await expect(launcher(page)).toBeFocused()
  expect(await page.evaluate(() => (window as unknown as { keys: string[] }).keys)).toEqual([])
  await launcher(page).click()

  // Everything outside the visible box still belongs to the app.
  const box = await panel(page).boundingBox()
  const size = page.viewportSize()
  if (!box || !size) throw new Error('no box')
  const hits = await page.evaluate(
    (points) =>
      points.map(([x, y]) => !!document.elementFromPoint(x, y)?.closest('[data-playground]')),
    [
      [box.x + 20, box.y + 20],
      [box.x - 4, box.y + 20],
      [box.x + 20, box.y - 4],
      [size.width - 4, size.height - 4],
    ] as [number, number][],
  )
  expect(hits).toEqual([true, false, false, false])
})

/** Whether the panel is what the person sees and clicks there. */
const onTop = (page: Page) =>
  panel(page).evaluate((element) => {
    const { x, y } = element.getBoundingClientRect()
    return !!document.elementFromPoint(x + 20, y + 20)?.closest('[data-playground]')
  })

test('app đang mở hộp thoại của trình duyệt thì panel vẫn dùng được', async ({ page }) => {
  await page.goto(`${ON}/users`)
  await launcher(page).click()
  await page.evaluate(() => {
    for (const name of ['outer', 'inner']) {
      const dialog = document.createElement('dialog')
      dialog.id = name
      // Both would trap a fixed element that is only moved inside.
      dialog.style.cssText = 'transform: translateX(10px); overflow: hidden'
      dialog.innerHTML = `<label>Ghi chú ${name} <input></label>`
      document.querySelector('#root')?.append(dialog)
    }
  })
  const show = (id: string) =>
    page.locator(`#${id}`).evaluate((dialog: HTMLDialogElement) => dialog.showModal())

  const box = await panel(page).boundingBox()
  await openTab(page, 'Claude')
  await page.getByLabel('Mã ghép').fill('ABCD')
  for (const id of ['outer', 'inner']) {
    await show(id)
    await expect.poll(() => onTop(page)).toBe(true)
    // Same place, and what was typed is still there.
    expect(await panel(page).boundingBox()).toEqual(box)
    await expect(page.getByLabel('Mã ghép')).toHaveValue('ABCD')
    await page.getByLabel(`Ghi chú ${id}`).pressSequentially('app')
    await expect(page.getByLabel(`Ghi chú ${id}`)).toHaveValue('app')
  }
  await runScenario(page, 'empty')
  await expectRunning(page, 'empty')
  await expect(page.locator('dialog:modal')).toHaveCount(2)

  // Esc in the panel is for the panel, in the dialog for the dialog.
  await page.keyboard.press('Escape')
  await expect(launcher(page)).toBeFocused()
  await expect(page.locator('dialog:modal')).toHaveCount(2)
  await page.getByLabel('Ghi chú inner').press('Escape')
  await expect(page.locator('dialog:modal')).toHaveCount(1)
  await launcher(page).click()
  await expect.poll(() => onTop(page)).toBe(true)

  // Frameworks remove the element instead of closing it, and the panel is inside.
  await page.locator('#outer').evaluate((dialog) => dialog.remove())
  await expect(panel(page)).toBeVisible()
  await expectRunning(page, 'empty')
  expect(await panel(page).boundingBox()).toEqual(box)
})

test('hộp thoại giữ focus và đóng khi bấm ra ngoài không coi panel là bên ngoài', async ({
  page,
}) => {
  await page.goto(`${ON}/users`)
  await launcher(page).click()
  await page.evaluate(() => {
    const dialog = document.createElement('div')
    dialog.role = 'dialog'
    dialog.style.cssText = 'position: fixed; inset: 0 auto auto 0; background: white'
    dialog.innerHTML = '<label>Ghi chú <input></label>'
    document.body.append(dialog)
    const input = dialog.querySelector('input')
    input?.focus()
    const isOutside = (target: EventTarget | null) => !dialog.contains(target as Node | null)
    const close = () => dialog.remove()
    // What the usual dialog libraries do, taken together.
    const keepFocus = (event: FocusEvent) => {
      if (isOutside(event.type === 'focusin' ? event.target : event.relatedTarget)) input?.focus()
    }
    document.addEventListener('focusin', keepFocus)
    document.addEventListener('focusout', keepFocus)
    for (const type of ['pointerdown', 'mousedown', 'click']) {
      document.addEventListener(type, ({ target }) => isOutside(target) && close())
    }
    const blockScroll = (event: Event) => isOutside(event.target) && event.preventDefault()
    document.addEventListener('wheel', blockScroll, { passive: false })
    document.addEventListener('keydown', ({ key }) => key === 'Escape' && close(), true)
  })
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()

  await openTab(page, 'Claude')
  await page.getByLabel('Mã ghép').pressSequentially('ABCD')
  await expect(page.getByLabel('Mã ghép')).toHaveValue('ABCD')
  await runScenario(page, 'empty')
  await expectRunning(page, 'empty')

  await page.getByRole('button', { name: 'Tạo kịch bản' }).click()
  const scroller = panel(page).locator('.body')
  await scroller.hover()
  await page.mouse.wheel(0, 200)
  await expect.poll(() => scroller.evaluate(({ scrollTop }) => scrollTop)).toBeGreaterThan(0)

  await page.getByRole('button', { name: 'Đóng', exact: true }).focus()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeVisible()
  await expect(panel(page)).toBeHidden()
  // The dialog itself works as before.
  await page.getByLabel('Ghi chú').press('Escape')
  await expect(dialog).toBeHidden()
})

for (const [width, height] of [
  [360, 640],
  [360, 400],
] as const) {
  test(`màn hình ${width}x${height}: thu gọn thì app vẫn dùng được, mở ra thì không tràn`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await page.goto(`${ON}/users`)
    await expect(page.getByTestId('total')).toHaveText('2 thành viên')
    const small = await launcher(page).boundingBox()
    expect(small?.height).toBeLessThan(60)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)

    await launcher(page).click()
    const box = await panel(page).boundingBox()
    if (!box) throw new Error('no box')
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    await openTab(page, 'Claude')
    // The last control can be reached by scrolling inside the panel.
    await page.getByRole('button', { name: 'Kết nối' }).scrollIntoViewIfNeeded()
    await expect(page.getByRole('button', { name: 'Kết nối' })).toBeInViewport()
    await expect(page.getByRole('button', { name: 'Thu gọn' })).toBeInViewport()
  })
}

test('kéo nút nổi khỏi chỗ cần bấm: không mở panel, tải lại vẫn ở đó', async ({ page }) => {
  const corner = async () => {
    const box = await page.locator('[data-playground]').boundingBox()
    if (!box) throw new Error('no box')
    return { left: box.x, right: 1280 - box.x - box.width, bottom: 720 - box.y - box.height }
  }
  const drag = async (by: [number, number]) => {
    const box = await launcher(page).boundingBox()
    if (!box) throw new Error('no box')
    const [x, y] = [box.x + 20, box.y + 20]
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + by[0] / 2, y + by[1] / 2)
    await page.mouse.move(x + by[0], y + by[1])
    await page.mouse.up()
  }
  await page.goto(`${ON}/users`)
  await expect(launcher(page)).toBeVisible()
  expect(await corner()).toMatchObject({ right: 12, bottom: 12 })

  await drag([0, -200])
  await expect.poll(corner).toMatchObject({ right: 12, bottom: 212 })
  await expect(panel(page)).toHaveCount(0)
  await page.reload()
  await expect(launcher(page)).toBeVisible()
  expect(await corner()).toMatchObject({ right: 12, bottom: 212 })

  // The open panel needs the height. Collapsed, the button is back where it was put.
  await launcher(page).click()
  await expect(panel(page)).toBeVisible()
  await expect.poll(corner).toMatchObject({ right: 12, bottom: 12 })
  await page.keyboard.press('Escape')
  await expect.poll(corner).toMatchObject({ right: 12, bottom: 212 })

  await drag([-900, 0])
  await expect.poll(corner).toMatchObject({ left: 12, bottom: 212 })
  // Never out of the window.
  await drag([0, -480])
  await expect.poll(async () => (await launcher(page).boundingBox())?.y).toBeGreaterThanOrEqual(12)
  await drag([0, 686])
  await expect.poll(corner).toMatchObject({ left: 12, bottom: 12 })

  await launcher(page).focus()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowRight')
  await expect.poll(corner).toMatchObject({ right: 12, bottom: 36 })
  // A click with the keyboard right after a drag still opens it.
  await page.keyboard.press('Enter')
  await expect(panel(page)).toBeVisible()
})

test('kéo để đổi kích thước: góc dưới đứng yên, nhớ cỡ ở mọi tab, bấm đúp để về cỡ gốc', async ({
  page,
  context,
}) => {
  const box = async (of = page) => {
    const found = await panel(of).boundingBox()
    if (!found) throw new Error('no box')
    return found
  }
  const size = async (of = page) => {
    const { width, height } = await box(of)
    return [width, height]
  }
  const drag = async (from: [number, number], by: [number, number]) => {
    await page.mouse.move(...from)
    await page.mouse.down()
    await page.mouse.move(from[0] + by[0] / 2, from[1] + by[1] / 2)
    await page.mouse.move(from[0] + by[0], from[1] + by[1])
    await page.mouse.up()
  }
  await page.goto(`${ON}/users`)
  await launcher(page).click()
  expect(await size()).toEqual([420, 640])

  // The window is 1280x720. The corner is above and to the left when the panel is on the right.
  let at = await box()
  await drag([at.x + 6, at.y + 6], [-150, 200])
  expect(await size()).toEqual([570, 440])
  at = await box()
  expect([at.x + at.width, at.y + at.height]).toEqual([1268, 708])
  // Dragging across the app neither selects its text nor clicks it.
  expect(await page.evaluate(() => getSelection()?.toString())).toBe('')
  await expect(page).toHaveURL(`${ON}/users`)

  await page.reload()
  expect(await size()).toEqual([570, 440])
  const other = await context.newPage()
  await other.goto(`${ON}/users`)
  await launcher(other).click()
  expect(await size(other)).toEqual([570, 440])

  // On the left the free edge is on the other side. Only that direction changes.
  await page.getByRole('button', { name: 'Sang trái' }).click()
  await expect.poll(async () => (await box()).x).toBe(12)
  at = await box()
  await drag([at.x + at.width - 3, at.y + 200], [50, 90])
  expect(await size()).toEqual([620, 440])
  expect((await box()).x).toBe(12)

  // Never larger than the window, never too small to use.
  at = await box()
  await drag([at.x + at.width - 6, at.y + 6], [650, -265])
  expect(await size()).toEqual([1256, 696])
  await drag([1262, 18], [-1257, 697])
  expect(await size()).toEqual([320, 280])

  at = await box()
  await page.mouse.dblclick(at.x + at.width - 6, at.y + 6)
  expect(await size()).toEqual([420, 640])
})

test('đổi kích thước bằng phím, cửa sổ nhỏ lại thì vẫn nhớ cỡ đã chọn', async ({ page }) => {
  await page.goto(`${ON}/users`)
  await launcher(page).click()
  const width = page.getByRole('separator', { name: 'Chiều rộng panel' })
  const height = page.getByRole('separator', { name: 'Chiều cao panel' })
  await width.focus()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(width).toHaveAttribute('aria-valuenow', '468')
  await height.focus()
  await page.keyboard.press('ArrowDown')
  await expect(height).toHaveAttribute('aria-valuenow', '616')
  const size = async () => {
    const box = await panel(page).boundingBox()
    return [box?.width, box?.height]
  }
  expect(await size()).toEqual([468, 616])

  await page.setViewportSize({ width: 420, height: 500 })
  expect(await size()).toEqual([396, 476])
  await page.setViewportSize({ width: 1280, height: 720 })
  expect(await size()).toEqual([468, 616])

  await page.keyboard.press('Enter')
  await width.press('Enter')
  expect(await size()).toEqual([420, 640])
})

test('app tự gọi lại thì nhật ký vẫn cho thấy lượt 500', async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('pilot:lab', JSON.stringify({ retryDelete: true }))
  })
  await page.goto(`${ON}/users`)
  await launcher(page).click()
  await runScenario(page, 'delete-retry')
  // On the left it does not cover the delete buttons.
  await page.getByRole('button', { name: 'Sang trái' }).click()
  await expect(page.getByTestId('total')).toHaveText('2 thành viên')
  await page.getByRole('button', { name: 'Xóa Lan Hương', exact: true }).click()
  await expect(page.getByTestId('total')).toHaveText('1 thành viên')
  await expect(page.getByRole('alert')).toHaveCount(0)
  const log = await openLog(page)
  await expect(log.getByRole('row', { name: 'users.delete 1 500' })).toBeVisible()
  await expect(log.getByRole('row', { name: 'users.delete 2 204' })).toBeVisible()
  // Paths, params and names stay out of the log.
  await expect(log).not.toContainText(/\/api|Lan Hương/)
  // The id 42 is looked for in this column only: next to it, the time may contain 42 as well.
  await expect(log.locator('td:nth-child(2)')).toHaveText([
    'Danh sách thành viên users.list',
    'Xóa thành viên users.delete',
    'Xóa thành viên users.delete',
    'Danh sách thành viên users.list',
  ])
})

test('hai tab chạy kịch bản khác nhau, tải lại vẫn giữ và đếm lượt riêng', async ({ context }) => {
  const [a, b] = [await context.newPage(), await context.newPage()]
  for (const page of [a, b]) {
    await page.goto(`${ON}/users`)
    await launcher(page).click()
  }
  await runScenario(a, 'empty')
  await runScenario(b, 'delete-retry')
  await b.getByRole('button', { name: 'Sang trái' }).click()
  await b.getByRole('button', { name: 'Xóa Lan Hương', exact: true }).click()
  await expect(b.getByRole('alert')).toContainText('HTTP 500')
  await expect(a.getByTestId('total')).toHaveText('0 thành viên')

  await a.reload()
  await b.reload()
  await expect(a.getByTestId('total')).toHaveText('0 thành viên')
  await expect(b.getByTestId('total')).toHaveText('2 thành viên')
  // The turns of B start again, and its panel is still open.
  await b.getByRole('button', { name: 'Xóa Lan Hương', exact: true }).click()
  await expect(b.getByRole('alert')).toContainText('HTTP 500')
  await expect(panel(a)).toHaveCount(1)
  await expect(panel(b)).toHaveCount(1)
})

test('Claude đề xuất khi panel đang thu gọn: tự mở, không cướp focus', async ({ page }) => {
  const client = await connectClient(PANEL)
  try {
    await page.goto(`${ON}/users`)
    await launcher(page).click()
    await pair(page, await readPairingCode(PANEL))
    await expect(page.getByTestId('connection')).toHaveText('Đã ghép với Claude')
    await page.getByRole('button', { name: 'Thu gọn' }).click()
    await page.getByLabel('Tìm theo tên').fill('lan')
    await callTool(client, 'apply_scenario', { preset: 'empty' })
    await expect(page.getByRole('button', { name: 'Xác nhận' })).toBeInViewport()
    await expect(page.getByLabel('Tìm theo tên')).toBeFocused()
    await page.getByRole('button', { name: 'Xác nhận' }).click()
    await expect(page.getByTestId('total')).toHaveText('0 thành viên')
  } finally {
    await client.close()
  }
})
