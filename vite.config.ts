import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Client-side only. Worker uses ES module format so we can `import` types/helpers.
export default defineConfig({
  plugins: [react()],
  base: './',
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
  },
})
