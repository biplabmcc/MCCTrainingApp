import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Same origin as the API in development, so the refresh cookie works.
  server: { port: 5173, proxy: { '/api': 'http://localhost:5080' } },
})
