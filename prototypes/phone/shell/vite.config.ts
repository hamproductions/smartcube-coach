import { join } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { instrument } from '../shared/instrument'

const repository = join(import.meta.dirname, '../../..')

export default defineConfig(({ mode }) => ({
  root: import.meta.dirname,
  base: './',
  publicDir: false,
  plugins: [
    { name: 'measuring-squares', enforce: 'pre', transform: (code, id) => mode !== 'phone' && id.endsWith('/cube/CubeRenderer.ts') ? instrument(code, 'web') : undefined },
    { name: 'no-waiting', enforce: 'pre', transform: (code, id) => ['instant', 'phone'].includes(mode) && id.endsWith('/cubedex/moveTracker.ts') ? code.replace('SLICE_PAIR_WINDOW_MS = 100', 'SLICE_PAIR_WINDOW_MS = 0') : undefined },
    react()
  ],
  css: { postcss: repository },
  resolve: { alias: { 'styled-system': join(repository, 'styled-system/'), 'personal-entry': join(repository, 'src/personal/none.ts') } },
  build: { outDir: `dist/${mode}`, emptyOutDir: true, modulePreload: false, target: 'es2022', rollupOptions: { input: join(import.meta.dirname, `${mode}.html`) } }
}))
