import { defineConfig } from 'tsdown'
import { thirdPartyLicenses } from '../../scripts/third-party-licenses.ts'

// Packages in devDependencies end up inside the output, so QC gets one file to run with Node.
export default defineConfig({
  entry: ['src/cli.ts'],
  platform: 'node',
  dts: true,
  fixedExtension: false,
  plugins: [thirdPartyLicenses()],
})
