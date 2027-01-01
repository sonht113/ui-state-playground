// Makes everything for trying Claude Desktop on an HTTPS test address:
//   dist-https/server  the test build with its server, for the machine behind HTTPS
//   dist-https/qc      the MCP server as one file and the steps, for the QC machine
// Usage: pnpm https-kit https://playground-test.example
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { run } from './run.ts'

const PLACEHOLDER = 'https://DIA-CHI-TEST'
const root = join(import.meta.dirname, '..')
const out = join(root, 'dist-https')
const origin = process.argv[2] ?? PLACEHOLDER

// The MCP server compares the whole origin, so a path or a slash at the end would never match.
if (origin !== PLACEHOLDER) {
  const url = URL.canParse(origin) ? new URL(origin) : null
  if (url?.protocol !== 'https:' || url.origin !== origin) {
    console.error(
      `Địa chỉ phải có dạng https://ten-mien, không có "/" ở cuối. Đang nhận: ${origin}`,
    )
    process.exit(1)
  }
}

const pnpm = (args: string[], env: Record<string, string> = {}) =>
  run('pnpm', args, { cwd: root, stdio: 'inherit', env: { ...process.env, ...env } })
const vite = ['--filter', 'demo-react', 'exec', 'vite', 'build', '--emptyOutDir', '--outDir']

rmSync(out, { recursive: true, force: true })
pnpm(['build:packages'])
pnpm([...vite, join(out, 'server/dist')], { VITE_PLAYGROUND: '1' })
pnpm([...vite, join(out, 'server/server'), '--ssr', 'server/test-server.ts'])
writeFileSync(
  join(out, 'server/package.json'),
  `${JSON.stringify({ private: true, type: 'module', scripts: { start: 'node server/test-server.js' } }, null, 2)}\n`,
)

const commit = execFileSync('git', ['describe', '--always', '--dirty', '--exclude=*'], {
  cwd: root,
  encoding: 'utf8',
}).trim()
mkdirSync(join(out, 'qc'))
const mcp = join(root, 'packages/playground-mcp/dist')
copyFileSync(join(mcp, 'cli.js'), join(out, 'qc/playground-mcp.mjs'))
copyFileSync(join(mcp, 'THIRD-PARTY-LICENSES.txt'), join(out, 'qc/THIRD-PARTY-LICENSES.txt'))
writeFileSync(
  join(out, 'qc/huong-dan.md'),
  readFileSync(join(root, 'docs/qc-https.md'), 'utf8')
    .replaceAll(PLACEHOLDER, origin)
    .replaceAll('MA-BAN-BUILD', commit),
)

console.log(`\nXong, bản build ${commit}:
  dist-https/server  đưa lên máy test, chạy "node server/test-server.js"
  dist-https/qc      nén lại rồi gửi QC`)
if (origin === PLACEHOLDER) {
  console.log(`  Chưa có địa chỉ: chạy lại "pnpm https-kit https://ten-mien" trước khi gửi QC.`)
}
