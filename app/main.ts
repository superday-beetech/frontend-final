import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'
import { setupDirectives } from './plugins/directives'
import { setupErrorHandler } from './plugins/error-handler'
import { setupHttp } from './plugins/http'
import '@/assets/main.css'

const app = createApp(App)

app.use(createPinia())
app.use(router)

setupDirectives(app)
setupHttp(router)
setupErrorHandler(app)

app.mount('#app')

window.__ACN_APP_MOUNTED__ = true

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, {
      scope: import.meta.env.BASE_URL,
    }).catch((error) => {
      console.warn('[PWA] Service worker registration failed:', error)
    })
  }, { once: true })
}
