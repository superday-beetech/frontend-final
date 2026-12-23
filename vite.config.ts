import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'
import { readFileSync } from 'node:fs'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const isDev = mode === 'development'
  const list = (value: string | undefined, fallback: string[]) => value ? value.split(',').map(item => item.trim()).filter(Boolean) : fallback
  const httpsKey = env.VITE_DEV_HTTPS_KEY
  const httpsCert = env.VITE_DEV_HTTPS_CERT
  const devHttps = isDev && httpsKey && httpsCert ? { key: readFileSync(httpsKey), cert: readFileSync(httpsCert) } : undefined

  return {
    base: isDev ? '/' : '/acn/',

    plugins: [vue(), tailwindcss()],

    resolve: {
      alias: {
        '@': fileURLToPath(new URL('.', import.meta.url)),
      },
    },

    build: {
      outDir: '../cakra/public/acn',
      emptyOutDir: true,
      manifest: true,

      rollupOptions: {
        input: fileURLToPath(new URL('./index.html', import.meta.url)),

        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('@lucide/vue')) return 'icons'
              if (id.includes('vue') || id.includes('pinia')) return 'vue'
              return 'vendor'
            }
          },
        },
      },
    },

    server: {
      host: '0.0.0.0',
      port: 5173,
      allowedHosts: list(env.VITE_DEV_ALLOWED_HOSTS, ['cakra.test']),
      ...(devHttps ? { https: devHttps } : {}),

      cors: {
        origin: list(env.VITE_DEV_CORS_ORIGINS, ['https://cakra.test']),
      },

      proxy: {
        '/api': {
          target: env.VITE_DEV_API_TARGET || 'https://cakra.test',
          changeOrigin: true,
          secure: false,
        },

        '/uploads': {
          target: env.VITE_DEV_API_TARGET || 'https://cakra.test',
          changeOrigin: true,
          secure: false,
        },
      },
    },
  }
})
