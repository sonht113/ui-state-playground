// Packs the packages as npm would get them and installs them into the example, in place of the
// published ones that its package.json asks for.
//   node scripts/example.ts            into example/, to try by hand
//   node scripts/example.ts --outside  into a copy outside the repo, for the tests: inside it,
//                                      a missing dependency could still be found in the repo
//   … --oldest                       with the oldest React and Vite that the package allows
import { execFileSync } from 'node:child_process'
import { cpSync, readFileSync, rmSync } from 'node:fs'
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
// Not saved, so package.json keeps asking for the published ones.
const files = ['core', 'mcp'].map((name) => join(base, 'dist-packages', `${name}.tgz`))
const oldest = [
  ...['react@18.0.0', 'react-dom@18.0.0', '@types/react@18', '@types/react-dom@18'],
  ...['vite@7.0.0', '@vitejs/plugin-react@5.0.0'],
]
if (process.argv.includes('--oldest')) files.push(...oldest)
run(
  'npm',
  ['install', '--no-save', '--no-audit', '--no-fund', '--prefer-offline', ...files],
  example,
)

// Testing the published packages by mistake would hide what is wrong with the new ones.
const { packages } = JSON.parse(
  readFileSync(join(example, 'node_modules/.package-lock.json'), 'utf8'),
)
for (const name of ['core', 'mcp']) {
  const { resolved } = packages[`node_modules/@ui-state-playground/${name}`]
  if (!resolved.startsWith('file:')) throw new Error(`${name} came from ${resolved}`)
}
