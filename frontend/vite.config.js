import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// During development the React app runs on http://localhost:5173 and forwards
// every /api and /static request to the Flask backend on port 5000.
// That keeps the session cookie working (same origin for the browser).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://127.0.0.1:5000', changeOrigin: true },
      '/static': { target: 'http://127.0.0.1:5000', changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
})
