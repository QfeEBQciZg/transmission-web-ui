import { createApp, watch } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import './styles/index.scss'
import App from './App.vue'
import { i18n } from './i18n'
import { useUiStore } from './stores/ui'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(i18n)
app.use(ElementPlus)

// Keep the vue-i18n locale and document lang attribute in sync with persisted UI preference.
const ui = useUiStore(pinia)
watch(
  () => ui.locale,
  (locale) => {
    const target = i18n.global.locale as unknown
    if (target && typeof target === 'object' && 'value' in target) {
      ;(target as { value: typeof locale }).value = locale
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale
    }
  },
  { immediate: true },
)

app.mount('#app')
