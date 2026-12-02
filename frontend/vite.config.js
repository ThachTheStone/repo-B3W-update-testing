import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig(({ mode, command }) => {
  // read BROWSER from .env so the auto-open target is configurable, not hardcoded
  const env = loadEnv(mode, process.cwd(), '')
  if (env.BROWSER) process.env.BROWSER = env.BROWSER

  // Fail Vercel builds that forgot VITE_API_URL, so a preview/staging build can never
  // silently fall back to a wrong (or production) backend. Local and CI builds are unaffected.
  if (command === 'build' && process.env.VERCEL && !(env.VITE_API_URL || '').trim()) {
    throw new Error(
      `VITE_API_URL is not set for this Vercel build (environment: ${process.env.VERCEL_ENV}). ` +
      'Set it in Vercel -> Settings -> Environment Variables for Production and Preview.'
    )
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      target: 'esnext',
      chunkSizeWarningLimit: 1200,
    },
    server: {
      port: 5174,
      host: true,
      open: false,
    },
  }
})
