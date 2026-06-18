import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import type { Settings, AlgorithmType, SortOrder } from '@/types'
import { putToStore, getFromStore } from '@/lib/db'

const SETTINGS_KEY = 'app-settings'

const DEFAULT_SETTINGS: Settings = {
  algorithm: 'sm2',
  dailyNewCardLimit: 20,
  sortOrder: 'due',
  leechThreshold: 8,
  maximumInterval: 36500,
  fsrsWeights: [0.4, 0.9, 0.0, 2.1, 0.04, 1.4, 0.0, 0.8, 2.0, 0.6, 0.8, 0.0, 0.0, 0.5, 0.0, 0.0, 0.2, 1.2, 0.0, 0.0, 1.0],
  fsrsRequestRetention: 0.9,
  showAnswerTimer: false,
  autoFlipDelay: 0,
  theme: 'system',
  soundEnabled: false,
}

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref<Settings>({ ...DEFAULT_SETTINGS })
  const loaded = ref(false)

  async function loadSettings() {
    const saved = await getFromStore<Settings>('settings', SETTINGS_KEY)
    if (saved) {
      settings.value = { ...DEFAULT_SETTINGS, ...saved }
    }
    applyTheme(settings.value.theme)
    loaded.value = true
  }

  function applyTheme(theme: 'light' | 'dark' | 'system') {
    const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.classList.toggle('dark', isDark)
  }

  async function updateSettings(newSettings: Partial<Settings>) {
    settings.value = { ...settings.value, ...newSettings, id: SETTINGS_KEY } as Settings
    await putToStore('settings', settings.value as Settings & { id: string })
    if (newSettings.theme) {
      applyTheme(newSettings.theme)
    }
  }

  async function setAlgorithm(algorithm: AlgorithmType) {
    await updateSettings({ algorithm })
  }

  async function setDailyNewCardLimit(limit: number) {
    await updateSettings({ dailyNewCardLimit: limit })
  }

  async function setSortOrder(order: SortOrder) {
    await updateSettings({ sortOrder: order })
  }

  async function resetSettings() {
    await updateSettings({ ...DEFAULT_SETTINGS })
  }

  watch(() => settings.value.theme, applyTheme)

  return {
    settings,
    loaded,
    loadSettings,
    updateSettings,
    setAlgorithm,
    setDailyNewCardLimit,
    setSortOrder,
    resetSettings,
  }
})
