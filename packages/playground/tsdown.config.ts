import { defineConfig } from 'tsdown'

export default defineConfig([
  {
    entry: ['src/index.ts'],
    platform: 'browser',
    dts: true,
    // Shipped with the package so the worker always matches the bundled MSW version.
    copy: ['node_modules/msw/lib/mockServiceWorker.js', 'src/browser/guard.js'],
    fixedExtension: false,
  },
  {
    entry: { vite: 'src/vite/plugin.ts' },
    platform: 'node',
    dts: true,
    clean: false,
    fixedExtension: false,
  },
])
