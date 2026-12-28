import { playground } from '@ui-state-playground/core/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Goes into the public files of the site, which shows it in a frame.
export default defineConfig({
  base: '/ui-state-playground/demo/',
  plugins: [react(), playground()],
  build: { outDir: '../public/demo', emptyOutDir: true, chunkSizeWarningLimit: 2000 },
})
