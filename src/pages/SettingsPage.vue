<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  Settings,
  Brain,
  PlayCircle,
  SlidersHorizontal,
  Palette,
  Database,
  Download,
  Upload,
  AlertTriangle,
  CheckCircle,
  RefreshCw,
  Sun,
  Moon,
  Monitor,
} from 'lucide-vue-next'
import { useSettingsStore } from '@/stores/settings'
import { useCardStore } from '@/stores/card'
import { useStatsStore } from '@/stores/stats'
import { getDateString } from '@/lib/algorithm'
import type { AlgorithmType, SortOrder } from '@/types'

const settingsStore = useSettingsStore()
const cardStore = useCardStore()
const statsStore = useStatsStore()

const s = computed(() => settingsStore.settings)
const migrating = ref(false)
const migrateMessage = ref('')

const algorithmOptions = [
  { value: 'sm2', label: 'SM-2', desc: '经典算法，简单稳定' },
  { value: 'fsrs', label: 'FSRS', desc: '现代算法，更精准' },
]

const sortOrderOptions = [
  { value: 'due', label: '到期优先' },
  { value: 'random', label: '随机顺序' },
  { value: 'difficulty', label: '按难度排序' },
]

const themeOptions = [
  { value: 'light', label: '浅色', icon: Sun },
  { value: 'dark', label: '深色', icon: Moon },
  { value: 'system', label: '跟随系统', icon: Monitor },
]

async function handleAlgorithmChange(newAlg: AlgorithmType) {
  if (newAlg === s.value.algorithm) return

  migrating.value = true
  migrateMessage.value = '正在迁移历史数据...'

  try {
    await cardStore.migrateAlgorithm(newAlg)
    await settingsStore.setAlgorithm(newAlg)
    migrateMessage.value = '迁移完成！'
    setTimeout(() => {
      migrateMessage.value = ''
    }, 2000)
  } catch (err) {
    console.error(err)
    migrateMessage.value = '迁移失败，请重试'
  } finally {
    migrating.value = false
  }
}

function handleExportAll() {
  const data = statsStore.exportAllData()
  const blob = new Blob([data], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `all-data-backup-${getDateString(Date.now())}.json`
  a.click()
  URL.revokeObjectURL(url)
}

async function handleImportBackup(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  if (!confirm('导入备份会合并到现有数据，确认继续？')) {
    input.value = ''
    return
  }

  try {
    const text = await file.text()
    const data = JSON.parse(text)

    if (data.reviewLogs) {
      alert(`找到 ${data.reviewLogs.length} 条复习记录，备份格式兼容，请手动处理合并。`)
    }
  } catch (err) {
    console.error(err)
    alert('备份文件解析失败')
  }

  input.value = ''
}

async function handleResetSettings() {
  if (!confirm('确定要重置所有设置为默认值吗？')) return
  await settingsStore.resetSettings()
}

async function handleDailyLimitChange(e: Event) {
  const input = e.target as HTMLInputElement
  const val = parseInt(input.value)
  if (val >= 0 && val <= 500) {
    await settingsStore.setDailyNewCardLimit(val)
  }
}

async function handleSortOrderChange(val: SortOrder) {
  await settingsStore.setSortOrder(val)
}

async function handleThemeChange(val: 'light' | 'dark' | 'system') {
  await settingsStore.updateSettings({ theme: val })
}

async function handleRetentionChange(e: Event) {
  const input = e.target as HTMLInputElement
  const val = parseFloat(input.value)
  if (val >= 0.7 && val <= 0.98) {
    await settingsStore.updateSettings({ fsrsRequestRetention: val })
  }
}

async function handleMaxIntervalChange(e: Event) {
  const input = e.target as HTMLInputElement
  const val = parseInt(input.value)
  if (val >= 1) {
    await settingsStore.updateSettings({ maximumInterval: val })
  }
}

const totalCards = computed(() => cardStore.cards.length)
const totalDecks = computed(() => cardStore.getDeckCardCounts())
</script>

<template>
  <div class="space-y-6 max-w-3xl mx-auto">
    <div class="flex items-center gap-4">
      <div class="p-3 rounded-2xl bg-primary-50 dark:bg-primary-900/30">
        <Settings class="w-6 h-6 text-primary-500" />
      </div>
      <div>
        <h1 class="text-xl font-bold">设置</h1>
        <p class="text-sm text-slate-500 dark:text-slate-400">自定义你的学习体验</p>
      </div>
    </div>

    <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
      <div class="p-5 border-b border-slate-200 dark:border-slate-700 flex items-center gap-3">
        <Brain class="w-5 h-5 text-primary-500" />
        <h2 class="font-semibold">间隔重复算法</h2>
      </div>
      <div class="p-5 space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            v-for="opt in algorithmOptions"
            :key="opt.value"
            class="p-4 rounded-xl border-2 text-left transition-all"
            :class="
              s.algorithm === opt.value
                ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
            "
            :disabled="migrating"
            @click="handleAlgorithmChange(opt.value as AlgorithmType)"
          >
            <div class="flex items-center justify-between mb-1">
              <span class="font-semibold">{{ opt.label }}</span>
              <RefreshCw
                v-if="migrating && s.algorithm === opt.value"
                class="w-4 h-4 animate-spin text-primary-500"
              />
              <CheckCircle
                v-else-if="s.algorithm === opt.value"
                class="w-5 h-5 text-primary-500"
              />
            </div>
            <p class="text-xs text-slate-500 dark:text-slate-400">{{ opt.desc }}</p>
          </button>
        </div>

        <div
          v-if="migrateMessage"
          class="p-3 rounded-xl text-sm flex items-center gap-2"
          :class="
            migrateMessage.includes('完成')
              ? 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400'
              : migrateMessage.includes('失败')
                ? 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400'
                : 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'
          "
        >
          <RefreshCw v-if="migrating" class="w-4 h-4 animate-spin" />
          <CheckCircle v-else-if="migrateMessage.includes('完成')" class="w-4 h-4" />
          <AlertTriangle v-else class="w-4 h-4" />
          {{ migrateMessage }}
        </div>

        <div v-if="s.algorithm === 'fsrs'" class="pt-2 space-y-4">
          <div>
            <div class="flex items-center justify-between mb-2">
              <label class="text-sm font-medium">目标保留率</label>
              <span class="text-sm text-slate-500">{{ Math.round(s.fsrsRequestRetention * 100) }}%</span>
            </div>
            <input
              type="range"
              min="0.7"
              max="0.98"
              step="0.01"
              :value="s.fsrsRequestRetention"
              class="w-full accent-primary-500"
              @change="handleRetentionChange"
            />
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
              较高的保留率意味着更短的复习间隔，推荐 85% - 90%
            </p>
          </div>
        </div>
      </div>
    </div>

    <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
      <div class="p-5 border-b border-slate-200 dark:border-slate-700 flex items-center gap-3">
        <SlidersHorizontal class="w-5 h-5 text-primary-500" />
        <h2 class="font-semibold">复习设置</h2>
      </div>
      <div class="p-5 space-y-5">
        <div>
          <div class="flex items-center justify-between mb-2">
            <label class="text-sm font-medium">每日新卡上限</label>
            <span class="text-sm text-slate-500">{{ s.dailyNewCardLimit }} 张</span>
          </div>
          <input
            type="range"
            min="0"
            max="200"
            step="5"
            :value="s.dailyNewCardLimit"
            class="w-full accent-primary-500"
            @change="handleDailyLimitChange"
          />
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
            设置为 0 表示不学习新卡，避免学习负担过重
          </p>
        </div>

        <div>
          <label class="text-sm font-medium mb-3 block">复习顺序</label>
          <div class="grid grid-cols-3 gap-2">
            <button
              v-for="opt in sortOrderOptions"
              :key="opt.value"
              class="px-4 py-2.5 rounded-xl border text-sm font-medium transition-all"
              :class="
                s.sortOrder === opt.value
                  ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              "
              @click="handleSortOrderChange(opt.value as SortOrder)"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <div>
          <div class="flex items-center justify-between mb-2">
            <label class="text-sm font-medium">最大复习间隔</label>
            <span class="text-sm text-slate-500">{{ s.maximumInterval }} 天</span>
          </div>
          <input
            type="number"
            min="1"
            :value="s.maximumInterval"
            class="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
            @change="handleMaxIntervalChange"
          />
        </div>
      </div>
    </div>

    <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
      <div class="p-5 border-b border-slate-200 dark:border-slate-700 flex items-center gap-3">
        <Palette class="w-5 h-5 text-primary-500" />
        <h2 class="font-semibold">外观</h2>
      </div>
      <div class="p-5">
        <label class="text-sm font-medium mb-3 block">主题</label>
        <div class="grid grid-cols-3 gap-3">
          <button
            v-for="opt in themeOptions"
            :key="opt.value"
            class="p-4 rounded-xl border-2 text-center transition-all"
            :class="
              s.theme === opt.value
                ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
            "
            @click="handleThemeChange(opt.value as 'light' | 'dark' | 'system')"
          >
            <component :is="opt.icon" class="w-6 h-6 mx-auto mb-2" />
            <span class="text-sm font-medium">{{ opt.label }}</span>
          </button>
        </div>
      </div>
    </div>

    <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
      <div class="p-5 border-b border-slate-200 dark:border-slate-700 flex items-center gap-3">
        <Database class="w-5 h-5 text-primary-500" />
        <h2 class="font-semibold">数据管理</h2>
      </div>
      <div class="p-5 space-y-4">
        <div class="grid grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50">
          <div>
            <p class="text-xs text-slate-500 dark:text-slate-400">卡片总数</p>
            <p class="text-2xl font-bold mt-1">{{ totalCards }}</p>
          </div>
          <div>
            <p class="text-xs text-slate-500 dark:text-slate-400">卡组数量</p>
            <p class="text-2xl font-bold mt-1">{{ Object.keys(totalDecks).length }}</p>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            class="flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors font-medium"
            @click="handleExportAll"
          >
            <Download class="w-5 h-5" />
            导出所有数据
          </button>
          <label class="flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors font-medium cursor-pointer">
            <Upload class="w-5 h-5" />
            导入备份
            <input
              type="file"
              accept=".json"
              class="hidden"
              @change="handleImportBackup"
            />
          </label>
        </div>

        <div class="pt-4 border-t border-slate-200 dark:border-slate-700">
          <button
            class="flex items-center justify-center gap-2 w-full px-5 py-3 rounded-xl border-2 border-red-200 dark:border-red-800/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors font-medium"
            @click="handleResetSettings"
          >
            <AlertTriangle class="w-5 h-5" />
            重置所有设置
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
