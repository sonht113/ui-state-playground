import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resolveConfig } from 'vite'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { playground } from './plugin.ts'

let root: string
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'playground-plugin-'))
})
afterEach(() => {
  vi.unstubAllEnvs()
  rmSync(root, { recursive: true })
})

const valueFor = async (env: string | undefined) => {
  vi.stubEnv('VITE_PLAYGROUND', env)
  const plugins = [playground()]
  const { define } = await resolveConfig({ root, configFile: false, plugins }, 'build')
  return define?.['import.meta.env.VITE_PLAYGROUND']
}

test('always tells the app whether it is on, so a normal build can drop it', async () => {
  expect(await valueFor(undefined)).toBe('""')
  expect(await valueFor('0')).toBe('""')
  expect(await valueFor('1')).toBe('"1"')
})

test('refuses to be turned on by a .env file, which would lead to the real API', async () => {
  writeFileSync(join(root, '.env'), 'VITE_PLAYGROUND=1\n')
  await expect(valueFor(undefined)).rejects.toThrow('không đặt trong file .env')
  expect(await valueFor('1')).toBe('"1"')
})
