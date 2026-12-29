import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

const FILE = 'mockServiceWorker.js'

/**
 * Serves the mock worker from the base path of the app, only when VITE_PLAYGROUND=1.
 * A normal build does not contain it, nor the code behind `import.meta.env.VITE_PLAYGROUND === '1'`.
 */
export function playground(): Plugin {
  const enabled = process.env.VITE_PLAYGROUND === '1'
  const part = (name: string) => readFileSync(new URL(`./${name}`, import.meta.url), 'utf8')
  // One file, because the browser compares only that one when it looks for a new version.
  const read = () =>
    [part('guard.js'), part(FILE), "addEventListener('fetch', guardUnanswered)\n"].join('\n')
  return {
    name: 'ui-state-playground',
    // Vite 7 keeps a check of a variable that is not set, and everything behind it, in the build.
    config: () => ({
      define: { 'import.meta.env.VITE_PLAYGROUND': JSON.stringify(enabled ? '1' : '') },
    }),
    configResolved({ env }) {
      // The line above hides it from the app, which would then call the real API.
      if (!enabled && env.VITE_PLAYGROUND === '1') {
        throw new Error(
          'VITE_PLAYGROUND=1 phải là biến môi trường khi chạy Vite, không đặt trong file .env.',
        )
      }
    },
    configureServer(server) {
      if (!enabled) return
      server.middlewares.use(`${server.config.base}${FILE}`, (_req, res) => {
        res.setHeader('content-type', 'text/javascript')
        res.setHeader('cache-control', 'no-store')
        res.end(read())
      })
    },
    generateBundle() {
      if (enabled) this.emitFile({ type: 'asset', fileName: FILE, source: read() })
    },
  }
}
