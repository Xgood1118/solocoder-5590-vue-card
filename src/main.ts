import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'
import router from './router'
import { useSettingsStore } from './stores/settings'
import { useDeckStore } from './stores/deck'
import { useCardStore } from './stores/card'
import { useStatsStore } from './stores/stats'

async function bootstrap() {
  const app = createApp(App)
  const pinia = createPinia()

  app.use(pinia)
  app.use(router)

  const settingsStore = useSettingsStore()
  const deckStore = useDeckStore()
  const cardStore = useCardStore()
  const statsStore = useStatsStore()

  await Promise.all([
    settingsStore.loadSettings(),
    deckStore.loadAll(),
    cardStore.loadCards(),
    statsStore.loadAll(),
  ])

  app.mount('#app')
}

bootstrap()
