import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { FILM } from './src/content/film'

/**
 * index.html starts the film's first frame downloading before any script has
 * run. Its folder comes from src/content/film.ts, so a new film is still a
 * one-line change.
 */
function filmPreload(): Plugin {
  return {
    name: 'film-preload',
    transformIndexHtml(html) {
      return html.replace(/%FILM_DIR%/g, `/film/${FILM.id}`)
    },
  }
}

export default defineConfig({
  plugins: [react(), filmPreload()],
  base: '/',
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  define: {
    __BUILD_DATE__: JSON.stringify(new Date().toISOString()),
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    minify: 'terser',
    // lets the SEO script give each page's HTML its own code to preload
    manifest: true,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
  },
  server: {
    port: 3000,
    open: false,
  },
})
