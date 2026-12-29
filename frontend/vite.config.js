import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// During development the React app runs on http://localhost:5173 and forwards
// every /api and /images request to the Spring Boot backend on port 8080.
// That keeps the session cookie working (same origin for the browser).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://127.0.0.1:8080', changeOrigin: true },
      '/images': { target: 'http://127.0.0.1:8080', changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
})
