import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],

  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },

  css: {
    preprocessorOptions: {
      scss: {
        api: 'modern-compiler',
        additionalData: `@use "@/styles/index" as *;`,
      },
    },
  },

  // Em DEV: proxy /api para o Go em localhost:8080
  // Em BUILD: não é necessário — Go serve tudo na mesma porta
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },

  build: {
    // Pasta de saída: backend/dist (ao lado do executável Go)
    outDir: '../backend/dist',
    emptyOutDir: true,
  },
})
