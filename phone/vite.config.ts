import { join } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const repository = join(import.meta.dirname, '..')

export default defineConfig({
  root: import.meta.dirname,
  base: './',
  publicDir: false,
  plugins: [react()],
  css: { postcss: repository },
  resolve: { alias: { 'styled-system': join(repository, 'styled-system/') } },
  build: { outDir: 'www', emptyOutDir: true, modulePreload: false, target: 'es2022', chunkSizeWarningLimit: 4000 }
})
