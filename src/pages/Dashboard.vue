<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  PlayCircle,
  BookOpen,
  Target,
  TrendingUp,
  Calendar as CalendarIcon,
  Award,
  Sparkles,
  ArrowRight,
} from 'lucide-vue-next'
import { Bar } from 'vue-chartjs'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js'
import { useCardStore } from '@/stores/card'
import { useStatsStore } from '@/stores/stats'
import { useDeckStore } from '@/stores/deck'
import { forecastDueCards } from '@/lib/algorithm'

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend)

const router = useRouter()
const cardStore = useCardStore()
const statsStore = useStatsStore()
const deckStore = useDeckStore()

const todayDue = computed(() => cardStore.todayDueCards.length)
const streak = computed(() => statsStore.streak)
const accuracy = computed(() => statsStore.accuracy)
const todayReviewed = computed(() => statsStore.todayStats.cardsReviewed)
const newCardsToday = computed(() => statsStore.todayStats.newCards)

const deckCounts = computed(() => cardStore.getDeckCardCounts())

const forecastData = computed(() => {
  const intervals = cardStore.getIntervals()
  return forecastDueCards(intervals, 30)
})

const forecastChart = computed(() => ({
  labels: forecastData.value.map(f => {
    const d = new Date(f.date)
    return `${d.getMonth() + 1}/${d.getDate()}`
  }),
  datasets: [
    {
      label: '到期卡片数',
      data: forecastData.value.map(f => f.count),
      backgroundColor: 'rgba(59, 130, 246, 0.7)',
      borderRadius: 4,
    },
  ],
}))

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
  },
  scales: {
    y: {
      beginAtZero: true,
      ticks: { precision: 0 },
    },
  },
}

const heatmapDays = computed(() => {
  const result: { date: string; count: number; row: number; col: number }[] = []
  const now = new Date()
  now.setHours(0, 0, 0, 0)

  const totalDays = 23 * 7
  const start = new Date(now.getTime() - totalDays * 24 * 60 * 60 * 1000)

  const firstDay = start.getDay()
  for (let i = 0; i < firstDay; i++) {
    result.push({ date: '', count: -1, row: i, col: 0 })
  }

  for (let i = 0; i < totalDays; i++) {
    const d = new Date(start.getTime() + i * 24 * 60 * 60 * 1000)
    const dateStr = d.toISOString().split('T')[0]
    const count = statsStore.heatmapData[dateStr] || 0
    result.push({
      date: dateStr,
      count,
      row: (firstDay + i) % 7,
      col: Math.floor((firstDay + i) / 7),
    })
  }

  return result
})

const maxHeatmapCount = computed(() =>
  Math.max(1, ...Object.values(statsStore.heatmapData))
)

function getHeatmapColor(count: number): string {
  if (count < 0) return 'transparent'
  if (count === 0) return '#e2e8f0'
  const ratio = Math.min(1, count / maxHeatmapCount.value)
  if (ratio < 0.25) return '#93c5fd'
  if (ratio < 0.5) return '#60a5fa'
  if (ratio < 0.75) return '#3b82f6'
  return '#1d4ed8'
}

function startQuickReview() {
  if (todayDue.value > 0) {
    router.push('/review')
  }
}
</script>

<template>
  <div class="space-y-6">
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <div
        class="bg-white dark:bg-slate-800 rounded-xl p-5 shadow-sm border border-slate-200 dark:border-slate-700 hover:shadow-md transition-shadow cursor-pointer"
        @click="startQuickReview"
      >
        <div class="flex items-start justify-between">
          <div>
            <p class="text-sm text-slate-500 dark:text-slate-400">今日待复习</p>
            <p class="text-3xl font-bold mt-2 text-primary-600 dark:text-primary-400">{{ todayDue }}</p>
            <p v-if="todayDue > 0" class="text-xs text-slate-400 mt-2 flex items-center gap-1">
              点击开始复习 <ArrowRight class="w-3 h-3" />
            </p>
          </div>
          <div class="p-3 bg-primary-50 dark:bg-primary-900/30 rounded-xl">
            <Target class="w-6 h-6 text-primary-500" />
          </div>
        </div>
      </div>

      <div class="bg-white dark:bg-slate-800 rounded-xl p-5 shadow-sm border border-slate-200 dark:border-slate-700">
        <div class="flex items-start justify-between">
          <div>
            <p class="text-sm text-slate-500 dark:text-slate-400">连续打卡</p>
            <p class="text-3xl font-bold mt-2 flex items-baseline gap-1">
              {{ streak }}
              <span class="text-sm font-normal text-slate-400">天</span>
            </p>
          </div>
          <div class="p-3 bg-orange-50 dark:bg-orange-900/30 rounded-xl">
            <Award class="w-6 h-6 text-orange-500" />
          </div>
        </div>
      </div>

      <div class="bg-white dark:bg-slate-800 rounded-xl p-5 shadow-sm border border-slate-200 dark:border-slate-700">
        <div class="flex items-start justify-between">
          <div>
            <p class="text-sm text-slate-500 dark:text-slate-400">今日已复习</p>
            <p class="text-3xl font-bold mt-2">{{ todayReviewed }}</p>
            <p v-if="newCardsToday > 0" class="text-xs text-green-500 mt-1">
              +{{ newCardsToday }} 张新卡
            </p>
          </div>
          <div class="p-3 bg-green-50 dark:bg-green-900/30 rounded-xl">
            <BookOpen class="w-6 h-6 text-green-500" />
          </div>
        </div>
      </div>

      <div class="bg-white dark:bg-slate-800 rounded-xl p-5 shadow-sm border border-slate-200 dark:border-slate-700">
        <div class="flex items-start justify-between">
          <div>
            <p class="text-sm text-slate-500 dark:text-slate-400">正确率</p>
            <p class="text-3xl font-bold mt-2">{{ accuracy }}%</p>
          </div>
          <div class="p-3 bg-purple-50 dark:bg-purple-900/30 rounded-xl">
            <TrendingUp class="w-6 h-6 text-purple-500" />
          </div>
        </div>
      </div>
    </div>

    <div class="bg-white dark:bg-slate-800 rounded-xl p-5 shadow-sm border border-slate-200 dark:border-slate-700">
      <div class="flex items-center justify-between mb-4">
        <h3 class="font-semibold text-lg flex items-center gap-2">
          <CalendarIcon class="w-5 h-5 text-primary-500" />
          30天学习热力图
        </h3>
      </div>
      <div class="overflow-x-auto pb-2">
        <div class="inline-grid gap-1" :style="{ gridTemplateRows: 'repeat(7, minmax(0, 1fr))' }">
          <template v-for="i in 24" :key="i">
            <div
              v-for="cell in heatmapDays.filter(d => d.col === i - 1)"
              :key="`${i}-${cell.row}`"
              class="heatmap-cell"
              :style="{
                backgroundColor: getHeatmapColor(cell.count),
                gridRow: cell.row + 1,
                gridColumn: i,
              }"
              :title="cell.date ? `${cell.date}: ${cell.count} 张` : ''"
            />
          </template>
        </div>
      </div>
      <div class="flex items-center justify-end gap-2 mt-4 text-xs text-slate-500">
        <span>少</span>
        <div class="flex gap-1">
          <div class="w-3 h-3 rounded-sm bg-slate-200 dark:bg-slate-600" />
          <div class="w-3 h-3 rounded-sm bg-blue-200" />
          <div class="w-3 h-3 rounded-sm bg-blue-400" />
          <div class="w-3 h-3 rounded-sm bg-blue-500" />
          <div class="w-3 h-3 rounded-sm bg-blue-700" />
        </div>
        <span>多</span>
      </div>
    </div>

    <div class="bg-white dark:bg-slate-800 rounded-xl p-5 shadow-sm border border-slate-200 dark:border-slate-700">
      <div class="flex items-center justify-between mb-4">
        <h3 class="font-semibold text-lg flex items-center gap-2">
          <Sparkles class="w-5 h-5 text-primary-500" />
          未来30天到期预测
        </h3>
      </div>
      <div class="h-64">
        <Bar :data="forecastChart" :options="chartOptions" />
      </div>
    </div>

    <div
      v-if="deckStore.sortedDecks.length > 0"
      class="bg-white dark:bg-slate-800 rounded-xl p-5 shadow-sm border border-slate-200 dark:border-slate-700"
    >
      <div class="flex items-center justify-between mb-4">
        <h3 class="font-semibold text-lg">卡组概览</h3>
        <button
          class="text-sm text-primary-600 dark:text-primary-400 hover:underline"
          @click="router.push('/decks')"
        >
          管理卡组
        </button>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div
          v-for="deck in deckStore.sortedDecks.slice(0, 6)"
          :key="deck.id"
          class="group p-4 border border-slate-200 dark:border-slate-700 rounded-xl hover:border-primary-300 dark:hover:border-primary-600 transition-colors cursor-pointer"
          @click="router.push(`/decks/${deck.id}`)"
        >
          <div class="flex items-start justify-between mb-3">
            <h4 class="font-medium group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
              {{ deck.name }}
            </h4>
            <button
              v-if="(deckCounts[deck.id]?.due || 0) > 0"
              class="text-xs px-2 py-1 bg-primary-500 text-white rounded-full"
              @click.stop="router.push(`/review/${deck.id}`)"
            >
              <PlayCircle class="w-3 h-3 inline mr-1" />
              复习
            </button>
          </div>
          <div class="flex items-center gap-4 text-xs text-slate-500">
            <span>
              <BookOpen class="w-3 h-3 inline mr-1" />
              {{ deckCounts[deck.id]?.total || 0 }} 张
            </span>
            <span class="text-orange-500">
              {{ deckCounts[deck.id]?.due || 0 }} 待复习
            </span>
            <span class="text-green-500">
              {{ deckCounts[deck.id]?.new || 0 }} 新
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
