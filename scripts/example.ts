// Packs the packages as npm would get them and installs them into the example.
//   node scripts/example.ts            into example/, to try by hand
//   node scripts/example.ts --outside  into a copy outside the repo, for the tests: inside it,
//                                      a missing dependency could still be found in the repo
import { execFileSync } from 'node:child_process'
import { cpSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { OUTSIDE } from '../tests/example/outside.ts'

const root = resolve(import.meta.dirname, '..')
const tarballs = join(root, 'dist-packages')
const run = (command: string, args: string[], cwd = root) =>
  execFileSync(command, args, { cwd, stdio: 'inherit' })

run('pnpm', ['build:packages'])
rmSync(tarballs, { recursive: true, force: true })
for (const [dir, name] of [
  ['packages/playground', 'core'],
  ['packages/playground-mcp', 'mcp'],
] as const) {
  run('pnpm', ['pack', '--out', join(tarballs, `${name}.tgz`)], join(root, dir))
}

const outside = process.argv.includes('--outside')
const base = outside ? OUTSIDE : root
if (outside) {
  rmSync(OUTSIDE, { recursive: true, force: true })
  cpSync(tarballs, join(OUTSIDE, 'dist-packages'), { recursive: true })
  cpSync(join(root, 'example'), join(OUTSIDE, 'example'), {
    recursive: true,
    filter: (path) => !/\/(node_modules|dist|dist-test)$/.test(path),
  })
}
const example = join(base, 'example')
// The version stays the same between builds, so npm would keep the old files.
rmSync(join(example, 'node_modules'), { recursive: true, force: true })
run('npm', ['install', '--no-audit', '--no-fund', '--prefer-offline'], example)
