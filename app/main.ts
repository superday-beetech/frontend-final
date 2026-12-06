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
