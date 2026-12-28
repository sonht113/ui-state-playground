import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// The worker only exists in builds made with VITE_PLAYGROUND=1.
const mockWorker = (): Plugin => ({
  name: 'pilot-mock-worker',
  apply: () => process.env.VITE_PLAYGROUND === '1',
  generateBundle() {
    const path = createRequire(import.meta.url).resolve('@team/playground/mockServiceWorker.js')
    this.emitFile({ type: 'asset', fileName: 'mockServiceWorker.js', source: readFileSync(path) })
  },
})

export default defineConfig({ plugins: [react(), mockWorker()] })
