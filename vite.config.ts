import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ ssrBuild }) => ({
  plugins: [react()],
  base: '/',
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: ssrBuild ? 'dist-ssr' : 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    minify: ssrBuild ? false : 'terser',
    cssCodeSplit: false,
    rollupOptions: ssrBuild
      ? {}
      : {
          output: {
            manualChunks: {
              vendor: ['react', 'react-dom', 'react-router-dom'],
            },
          },
        },
  },
  worker: {
    format: 'es',
  },
  server: {
    port: 5191,
    strictPort: true,
  },
  preview: {
    port: 5192,
    strictPort: true,
  },
}))
