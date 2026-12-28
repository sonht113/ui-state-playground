import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

const FILE = 'mockServiceWorker.js'

/**
 * Serves the mock worker from the base path of the app, only when VITE_PLAYGROUND=1.
 * A normal build does not contain it.
 */
export function playground(): Plugin {
  const part = (name: string) => readFileSync(new URL(`./${name}`, import.meta.url), 'utf8')
  // One file, because the browser compares only that one when it looks for a new version.
  const read = () =>
    [part('guard.js'), part(FILE), "addEventListener('fetch', guardUnanswered)\n"].join('\n')
  return {
    name: 'ui-state-playground',
    apply: () => process.env.VITE_PLAYGROUND === '1',
    configureServer(server) {
      server.middlewares.use(`${server.config.base}${FILE}`, (_req, res) => {
        res.setHeader('content-type', 'text/javascript')
        res.setHeader('cache-control', 'no-store')
        res.end(read())
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: FILE, source: read() })
    },
  }
}
