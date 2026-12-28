import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

const FILE = 'mockServiceWorker.js'

/**
 * Serves the mock worker from the root of the app, only when VITE_PLAYGROUND=1.
 * A normal build does not contain it.
 */
export function playground(): Plugin {
  const read = () => readFileSync(new URL(`./${FILE}`, import.meta.url), 'utf8')
  return {
    name: 'ui-state-playground',
    apply: () => process.env.VITE_PLAYGROUND === '1',
    configureServer(server) {
      server.middlewares.use(`/${FILE}`, (_req, res) => {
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
