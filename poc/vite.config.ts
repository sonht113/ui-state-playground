import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// The worker only exists in builds made with VITE_PLAYGROUND=1.
const mockWorker = (): Plugin => ({
  name: 'poc-mock-worker',
  apply: () => process.env.VITE_PLAYGROUND === '1',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'mockServiceWorker.js',
      source: readFileSync(new URL('./node_modules/msw/lib/mockServiceWorker.js', import.meta.url)),
    })
  },
})

export default defineConfig({ plugins: [react(), mockWorker()] })
