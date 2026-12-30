import { defineConfig } from 'tsdown'
import { thirdPartyLicenses } from '../../scripts/third-party-licenses.ts'

// Packages in devDependencies end up inside the output. That includes the shared contracts.
export default defineConfig([
  {
    entry: ['src/index.ts'],
    platform: 'browser',
    dts: true,
    // Shipped with the package so the worker always matches the bundled MSW version.
    copy: ['node_modules/msw/lib/mockServiceWorker.js', 'src/browser/guard.js'],
    fixedExtension: false,
    plugins: [thirdPartyLicenses(['node_modules/msw'])],
  },
  {
    entry: { vite: 'src/vite/plugin.ts', backlog: 'src/backlog/server.ts' },
    platform: 'node',
    dts: true,
    clean: false,
    fixedExtension: false,
  },
])
