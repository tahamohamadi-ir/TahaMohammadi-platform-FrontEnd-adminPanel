/// <reference types="vitest/config" />
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const adminBasePath = '/admin/'
const lxSite = process.env.LX_SITE_ORIGIN ?? 'https://tahamohamadi.ir'

export default defineConfig({
  base: adminBasePath,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(dirname, 'src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('katex')) return 'katex-vendor'
            if (id.includes('lucide-react')) return 'icons-vendor'
            if (id.includes('@tanstack/react-query')) return 'query-vendor'
            if (
              id.includes('/react/') ||
              id.includes('\\react\\') ||
              id.includes('/react-dom/') ||
              id.includes('\\react-dom\\') ||
              id.includes('react-router')
            ) {
              return 'react-vendor'
            }
          }
        },
      },
    },
  },
  server: {
    // Explicit IPv4 bind so Playwright's webServer probe (127.0.0.1) and the
    // dev proxy match, regardless of how the OS resolves `localhost`.
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/health': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/media': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      // The lesson preview loads the site's renderer (Learning v2 P2-02).
      '/lx-widgets': { target: lxSite, changeOrigin: true },
      '/katex': { target: lxSite, changeOrigin: true },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: true,
  },
})
