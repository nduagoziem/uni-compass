import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from '@/App.vue'
import { useThemeStore } from '@/stores/theme'
import { registerSW } from 'virtual:pwa-register'
import { installNetGuard } from '@/lib/net-guard'
import './styles/tokens.css'

if (import.meta.env.DEV) installNetGuard()

const pinia = createPinia()
const app = createApp(App)
app.use(pinia)

const theme = useThemeStore()
theme.init()

registerSW({ immediate: true })()

app.mount('#app')
