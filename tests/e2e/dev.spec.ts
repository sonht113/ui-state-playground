import { type ChildProcess, spawn } from 'node:child_process'
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { startWithPanelOpen } from './helpers.ts'

// A copy of the pilot, so the tests can edit files while `vite` is watching them.
const PILOT = 'apps/pilot'
const COPY = join(PILOT, '.tmp-dev')
const URL = 'http://localhost:5187'
const SERVER_PORT = 5188

let vite: ChildProcess
let server: Server
let realRequests = 0

const edit = (file: string, from: string, to: string) => {
  const path = join(COPY, file)
  const before = readFileSync(path, 'utf8')
  expect(before).toContain(from)
  writeFileSync(path, before.replace(from, to))
}

test.beforeAll(async () => {
  rmSync(COPY, { recursive: true, force: true })
  for (const item of ['index.html', 'vite.config.ts', 'src', 'shared', 'public']) {
    cpSync(join(PILOT, item), join(COPY, item), { recursive: true })
  }
  writeFileSync(join(COPY, 'blank.html'), '<!doctype html><title>blank</title>')
  writeFileSync(
    join(COPY, 'src/blank.ts'),
    `import { startPlayground } from '@team/playground'
import { config } from './playground.config.ts'
export const start = () => startPlayground({ ...config, refresh: async () => {} })`,
  )
  server = createServer((req, res) => {
    if (req.url?.startsWith('/api/')) realRequests++
    res.writeHead(200, { 'content-type': 'application/json' }).end('{"apiRequests":0}')
  }).listen(SERVER_PORT, 'localhost')
  vite = spawn(join(PILOT, 'node_modules/.bin/vite'), [COPY, '--port', '5187', '--strictPort'], {
    env: {
      ...process.env,
      VITE_PLAYGROUND: '1',
      VITE_BRIDGE_PORT: '4331',
      TEST_SERVER: `http://localhost:${SERVER_PORT}`,
    },
    stdio: 'ignore',
  })
  await expect
    .poll(
      () =>
        fetch(URL).then(
          (res) => res.status,
          () => 0,
        ),
      { timeout: 15_000 },
    )
    .toBe(200)
})
test.beforeEach(() => {
  realRequests = 0
})
test.afterAll(() => {
  vite.kill()
  server.close()
  rmSync(COPY, { recursive: true, force: true })
})

test('sửa code khi đang chạy: giữ kịch bản, không nhân đôi panel', async ({ page, context }) => {
  await startWithPanelOpen(context)
  await page.goto(`${URL}/users`)
  await expect(page.getByTestId('total')).toHaveText('2 thành viên')
  await page.getByLabel('Kịch bản').selectOption('Danh sách rỗng')
  await expect(page.getByTestId('total')).toHaveText('0 thành viên')

  // A component is swapped in place.
  edit('src/pages/Users.tsx', '<h1>Thành viên</h1>', '<h1>Thành viên mới</h1>')
  await expect(page.getByRole('heading', { name: 'Thành viên mới' })).toBeVisible()
  await expect(page.getByTestId('preset')).toHaveText('empty')
  await expect(page.getByLabel('Playground')).toHaveCount(1)

  // The scenarios are read on start, so changing them reloads the page.
  await page.getByLabel('Kịch bản').selectOption('Tải chậm 3 giây')
  await expect(page.getByTestId('total')).toHaveText('2 thành viên')
  edit('src/scenarios.ts', "name: 'Lan Hương'", "name: 'Lan Hương Mới'")
  await expect(page.getByRole('row', { name: 'Lan Hương Mới' })).toBeVisible()
  await expect(page.getByTestId('preset')).toHaveText('slow')
  await expect(page.getByLabel('Playground')).toHaveCount(1)
  expect(realRequests).toBe(0)
})

test('dispose gỡ sạch rồi chạy lại được, chạy hai lần thì báo lỗi', async ({ page }) => {
  await page.goto(`${URL}/blank.html`)
  const result = await page.evaluate(async () => {
    const { start } = await import(/* @vite-ignore */ `${location.origin}/src/blank.ts`)
    const register = navigator.serviceWorker.register
    const total = async () => (await (await fetch('/api/users')).json()).total
    const panels = async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
      return document.querySelectorAll('[data-playground]').length
    }
    const first = await start()
    const twice = await start().catch(String)
    const whileRunning = [await panels(), await total()]
    await first.dispose()
    const afterDispose = [await panels(), await total()]
    const restored = navigator.serviceWorker.register === register
    const second = await start()
    const again = [await panels(), await total()]
    await second.dispose()
    return { twice, whileRunning, afterDispose, restored, again }
  })
  expect(result).toEqual({
    twice: expect.stringContaining('đang chạy'),
    whileRunning: [1, 2],
    // The stand-in server answers without a total.
    afterDispose: [0, undefined],
    restored: true,
    again: [1, 2],
  })
  expect(realRequests).toBe(1)
})
