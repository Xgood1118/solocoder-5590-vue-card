<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  LayoutDashboard,
  FolderKanban,
  Settings,
  PlayCircle,
  Menu,
  X,
  Moon,
  Sun,
} from 'lucide-vue-next'
import { ref } from 'vue'
import { useSettingsStore } from '@/stores/settings'
import { useCardStore } from '@/stores/card'

const route = useRoute()
const router = useRouter()
const settingsStore = useSettingsStore()
const cardStore = useCardStore()
const sidebarOpen = ref(false)

const navItems = [
  { name: '仪表盘', path: '/', icon: LayoutDashboard },
  { name: '卡组', path: '/decks', icon: FolderKanban },
  { name: '复习', path: '/review', icon: PlayCircle },
  { name: '设置', path: '/settings', icon: Settings },
]

const dueCount = computed(() => cardStore.todayDueCards.length)

const isDark = computed(() => {
  const theme = settingsStore.settings.theme
  if (theme === 'dark') return true
  if (theme === 'light') return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
})

function toggleTheme() {
  const current = settingsStore.settings.theme
  const next = current === 'dark' ? 'light' : current === 'light' ? 'system' : 'dark'
  settingsStore.updateSettings({ theme: next })
}

function navigate(path: string) {
  router.push(path)
  sidebarOpen.value = false
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100">
    <div
      v-if="sidebarOpen"
      class="fixed inset-0 bg-black/50 z-40 lg:hidden"
      @click="sidebarOpen = false"
    />

    <aside
      class="fixed left-0 top-0 h-full w-64 bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 z-50 transform transition-transform duration-300"
      :class="sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'"
    >
      <div class="p-6 border-b border-slate-200 dark:border-slate-700">
        <div class="flex items-center justify-between">
          <h1 class="text-xl font-bold text-primary-600 dark:text-primary-400 flex items-center gap-2">
            <FolderKanban class="w-6 h-6" />
            <span>记忆卡片</span>
          </h1>
          <button
            class="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"
            @click="sidebarOpen = false"
          >
            <X class="w-5 h-5" />
          </button>
        </div>
      </div>

      <nav class="p-4 space-y-1">
        <button
          v-for="item in navItems"
          :key="item.path"
          class="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-colors relative"
          :class="
            route.path === item.path
              ? 'bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 font-medium'
              : 'hover:bg-slate-100 dark:hover:bg-slate-700'
          "
          @click="navigate(item.path)"
        >
          <component :is="item.icon" class="w-5 h-5" />
          <span>{{ item.name }}</span>
          <span
            v-if="item.name === '复习' && dueCount > 0"
            class="ml-auto bg-primary-500 text-white text-xs font-bold px-2 py-0.5 rounded-full"
          >
            {{ dueCount }}
          </span>
        </button>
      </nav>
    </aside>

    <div class="lg:ml-64">
      <header class="sticky top-0 z-30 bg-white/80 dark:bg-slate-800/80 backdrop-blur border-b border-slate-200 dark:border-slate-700">
        <div class="container flex items-center justify-between h-16">
          <div class="flex items-center gap-4">
            <button
              class="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"
              @click="sidebarOpen = true"
            >
              <Menu class="w-5 h-5" />
            </button>
            <h2 class="text-lg font-semibold">
              {{ route.meta?.title || '记忆卡片' }}
            </h2>
          </div>

          <div class="flex items-center gap-2">
            <button
              class="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              @click="toggleTheme"
              :title="`当前主题: ${settingsStore.settings.theme}`"
            >
              <Moon v-if="!isDark" class="w-5 h-5" />
              <Sun v-else class="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main class="container py-6">
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>
    </div>
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
