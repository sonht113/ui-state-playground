import { execFileSync } from 'node:child_process'
import { playground } from '@ui-state-playground/core/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// For `vite` on its own. The test server must be running to answer these.
const testServer = process.env.TEST_SERVER ?? 'http://localhost:5174'

/** Lets a bug report say which build it is about. */
function commit(): string {
  try {
    const args = ['describe', '--always', '--dirty', '--exclude=*']
    return execFileSync('git', args, { encoding: 'utf8', stdio: 'pipe' }).trim()
  } catch {
    return ''
  }
}

export default defineConfig({
  define: { 'import.meta.env.VITE_BUILD': JSON.stringify(process.env.VITE_BUILD ?? commit()) },
  plugins: [react(), playground()],
  server: { proxy: { '/api/': testServer, '/__test/': testServer } },
})
