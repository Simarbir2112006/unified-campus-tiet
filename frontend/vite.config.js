import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  if (mode === 'production') {
    const apiUrl = loadEnv(mode, '.', '').VITE_API_URL
    let parsedUrl
    try {
      parsedUrl = new URL(apiUrl)
    } catch {
      throw new Error('VITE_API_URL must be set to the deployed HTTPS API origin for production builds.')
    }
    if (parsedUrl.protocol !== 'https:' || !parsedUrl.hostname || parsedUrl.pathname !== '/' || parsedUrl.search || parsedUrl.hash) {
      throw new Error('VITE_API_URL must be an HTTPS origin without a path, query, or fragment.')
    }
  }

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
  }
})
