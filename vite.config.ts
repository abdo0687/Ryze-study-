/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Copy the server function into the build as `_worker.js`, where Cloudflare
 * Pages picks it up (advanced mode). It is not a public file.
 */
const pagesWorker = (): Plugin => ({
  name: 'crunchless-pages-worker',
  apply: 'build',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: '_worker.js',
      source: readFileSync(new URL('./worker/_worker.js', import.meta.url), 'utf8'),
    })
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pagesWorker()],
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'worker/**/*.test.js'],
  },
})
