import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

const dist = join(import.meta.dirname, 'dist')

/** Tells the offline worker which files this build has, so the installed app opens every page without a connection. */
const offlineFiles = {
  name: 'offline-files',
  apply: 'build' as const,
  closeBundle() {
    const files = readdirSync(join(dist, 'assets')).sort().map((name) => `assets/${name}`)
    const build = createHash('sha256').update(files.join()).update(readFileSync(join(dist, 'index.html'))).digest('hex').slice(0, 12)
    const worker = readFileSync(join(dist, 'sw.js'), 'utf8')
    writeFileSync(join(dist, 'sw.js'), worker.replace("BUILD = 'dev'", `BUILD = '${build}'`).replace('BUILD_ASSETS = []', `BUILD_ASSETS = ${JSON.stringify(files)}`))
  }
}

export default defineConfig({
  optimizeDeps: { entries: ['index.html'] },
  base: process.env.VITE_BASE_PATH ?? '/',
  plugins: [react(), offlineFiles],
  build: {
    // cubing.js starts its search worker from a plain module URL, so Vite bundles it as an
    // ordinary chunk and wraps its dynamic imports in the preload helper, which touches
    // `document` and kills the worker. Without preload lists the helper never reaches it.
    modulePreload: false
  },
  resolve: {
    alias: {
      'styled-system': join(import.meta.dirname, './styled-system/')
    }
  },
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:3001'
    }
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    // A shared CI runner is several times slower than this machine, and the trainer waits on a
    // 164-case F2L catalogue build before its first control enables. The default per-test
    // budget failed there while passing locally, which is the least useful kind of red.
    testTimeout: 60_000,
    hookTimeout: 60_000
  }
})
