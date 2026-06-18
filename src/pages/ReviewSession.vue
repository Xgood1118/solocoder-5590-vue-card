<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  RotateCcw,
  Check,
  X,
  Shuffle,
  Brain,
  Clock,
  Trophy,
  Sparkles,
} from 'lucide-vue-next'
import { useCardStore } from '@/stores/card'
import { useStatsStore } from '@/stores/stats'
import { useSettingsStore } from '@/stores/settings'
import { useDeckStore } from '@/stores/deck'
import { renderCardSide } from '@/lib/markdown'
import type { Card, Grade, ReviewSession as ReviewSessionType } from '@/types'

const route = useRoute()
const router = useRouter()
const cardStore = useCardStore()
const statsStore = useStatsStore()
const settingsStore = useSettingsStore()
const deckStore = useDeckStore()

const deckId = computed(() => route.params.deckId as string | undefined)
const deck = computed(() => deckId.value ? deckStore.getDeck(deckId.value) : null)

const reviewQueue = ref<Card[]>([])
const currentIndex = ref(0)
const isFlipped = ref(false)
const cardShownAt = ref(0)
const session = ref<ReviewSessionType | null>(null)
const sessionCorrect = ref(0)
const sessionWrong = ref(0)
const showSummary = ref(false)
const isScheduling = ref(false)

const currentCard = computed(() => reviewQueue.value[currentIndex.value])
const remaining = computed(() => reviewQueue.value.length - currentIndex.value)
const progress = computed(() => {
  if (reviewQueue.value.length === 0) return 0
  return Math.round((currentIndex.value / reviewQueue.value.length) * 100)
})

const currentEaseFactor = computed(() => {
  if (!currentCard.value) return 2.5
  if (currentCard.value.algorithm === 'fsrs') {
    return Math.max(1.3, (11 - currentCard.value.fsrs.difficulty) / 2)
  }
  return currentCard.value.sm2.easeFactor
})

const frontHtml = computed(() => {
  const template = deckStore.getTemplate(currentCard.value.templateId)
  return renderCardSide(template?.frontTemplate || '{{front}}', currentCard.value.front, currentCard.value.back, currentCard.value.cloze)
})

const backHtml = computed(() => {
  if (!currentCard.value) return ''
  const template = deckStore.getTemplate(currentCard.value.templateId)
  return renderCardSide(template?.backTemplate || '{{back}}', currentCard.value.front, currentCard.value.back, currentCard.value.cloze)
})

async function initSession() {
  const sortOrder = settingsStore.settings.sortOrder
  reviewQueue.value = cardStore.getDueCardsByDeck(deckId.value, sortOrder)
  currentIndex.value = 0
  isFlipped.value = false
  sessionCorrect.value = 0
  sessionWrong.value = 0
  showSummary.value = false

  if (reviewQueue.value.length > 0) {
    session.value = await statsStore.startSession(deckId.value || null)
    cardShownAt.value = Date.now()
  }
}

function flipCard() {
  if (!isFlipped.value) {
    isFlipped.value = true
  }
}

async function gradeCard(grade: Grade) {
  if (!currentCard.value || isScheduling.value) return

  isScheduling.value = true
  const reviewDuration = Date.now() - cardShownAt.value

  const result = await cardStore.reviewCard(currentCard.value.id, grade, reviewDuration)

  if (result) {
    await statsStore.addReviewLog({
      cardId: currentCard.value.id,
      deckId: currentCard.value.deckId,
      grade,
      previousInterval: result.previousInterval,
      newInterval: result.newInterval,
      previousEase: result.previousEase,
      newEase: result.newEase,
      reviewedAt: Date.now(),
      reviewDuration,
      algorithm: currentCard.value.algorithm,
    })

    if (session.value) {
      await statsStore.updateSession(session.value.id, {
        cardsReviewed: 1,
        correctCount: grade >= 3 ? 1 : 0,
        incorrectCount: grade < 3 ? 1 : 0,
      })
    }

    if (grade >= 3) {
      sessionCorrect.value++
    } else {
      sessionWrong.value++
      if (currentIndex.value < reviewQueue.value.length - 1) {
        const insertPos = Math.min(
          currentIndex.value + Math.floor(Math.random() * 5) + 2,
          reviewQueue.value.length
        )
        const clone = { ...currentCard.value }
        reviewQueue.value.splice(insertPos, 0, clone)
      }
    }
  }

  if (currentIndex.value < reviewQueue.value.length - 1) {
    currentIndex.value++
    isFlipped.value = false
    cardShownAt.value = Date.now()
  } else {
    if (session.value) {
      await statsStore.endSession(session.value.id)
    }
    showSummary.value = true
  }

  isScheduling.value = false
}

function handleReviewGrade(level: 1 | 2 | 3 | 4) {
  if (!isFlipped.value) {
    flipCard()
    return
  }

  let grade: Grade
  switch (level) {
    case 1: grade = 1; break
    case 2: grade = 2; break
    case 3: grade = 4; break
    case 4: grade = 5; break
  }
  gradeCard(grade)
}

function handleKeydown(e: KeyboardEvent) {
  if (showSummary.value) return

  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault()
    flipCard()
  } else if (['1', '2', '3', '4'].includes(e.key)) {
    e.preventDefault()
    handleReviewGrade(parseInt(e.key) as 1 | 2 | 3 | 4)
  }
}

function formatIntervalLabel(level: 1 | 2 | 3 | 4): string {
  if (!currentCard.value) return ''

  const base = currentCard.value.sm2.interval
  const ef = currentEaseFactor.value
  switch (level) {
    case 1: return '< 1分钟'
    case 2: return '< 10分钟'
    case 3:
      if (base === 0) return '1 天'
      if (base === 1) return '6 天'
      return `${Math.round(base * ef)} 天`
    case 4:
      if (base === 0) return '4 天'
      return `${Math.round(base * ef * 1.3)} 天`
  }
}

onMounted(() => {
  initSession()
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})

watch(() => route.params.deckId, () => {
  initSession()
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center gap-4">
      <button
        class="p-2 rounded-xl hover:bg-white dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors"
        @click="router.back()"
      >
        <ArrowLeft class="w-5 h-5" />
      </button>
      <div class="flex-1 min-w-0">
        <h1 class="text-xl font-bold">
          {{ deck ? `复习：${deck.name}` : '全部复习' }}
        </h1>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          {{ showSummary ? '复习完成' : `剩余 ${remaining} 张 · 进度 ${progress}%` }}
        </p>
      </div>
      <div class="hidden sm:flex items-center gap-4 text-sm">
        <span class="flex items-center gap-1 text-green-600 dark:text-green-400">
          <Check class="w-4 h-4" /> {{ sessionCorrect }}
        </span>
        <span class="flex items-center gap-1 text-red-600 dark:text-red-400">
          <X class="w-4 h-4" /> {{ sessionWrong }}
        </span>
      </div>
    </div>

    <div class="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
      <div
        class="h-full bg-gradient-to-r from-primary-500 to-primary-600 transition-all duration-500"
        :style="{ width: `${progress}%` }"
      />
    </div>

    <div v-if="reviewQueue.length === 0" class="text-center py-20">
      <div class="w-20 h-20 mx-auto mb-6 rounded-2xl bg-green-50 dark:bg-green-900/30 flex items-center justify-center">
        <Sparkles class="w-10 h-10 text-green-500" />
      </div>
      <h2 class="text-2xl font-bold mb-2">太棒了！</h2>
      <p class="text-slate-500 dark:text-slate-400 mb-8">
        当前没有需要复习的卡片，休息一下吧
      </p>
      <button
        class="px-6 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl font-medium transition-colors"
        @click="router.push('/decks')"
      >
        去添加卡片
      </button>
    </div>

    <div v-else-if="!showSummary && currentCard" class="max-w-3xl mx-auto">
      <div
        class="perspective-1000 w-full h-96 sm:h-[500px] cursor-pointer select-none"
        @click="flipCard"
      >
        <div
          class="relative w-full h-full transition-transform duration-700 transform-style-3d"
          :class="{ 'rotate-y-180': isFlipped }"
        >
          <div
            class="absolute inset-0 backface-hidden bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 p-8 flex flex-col overflow-hidden"
          >
            <div class="flex items-center justify-between mb-4">
              <div class="flex items-center gap-2">
                <span
                  class="text-xs px-2.5 py-1 rounded-full font-medium"
                  :class="{
                    'bg-slate-100 dark:bg-slate-700 text-slate-600': currentCard.status === 'new',
                    'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400': currentCard.status === 'learning',
                    'bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400': currentCard.status === 'relearning',
                    'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400': currentCard.status === 'review',
                  }"
                >
                  {{ currentCard.status === 'new' ? '新卡' : currentCard.status === 'learning' ? '学习中' : currentCard.status === 'relearning' ? '再学习' : '复习' }}
                </span>
                <span class="text-xs text-slate-400">
                  #{{ currentIndex + 1 }} / {{ reviewQueue.length }}
                </span>
              </div>
              <span class="text-xs text-slate-400 flex items-center gap-1">
                <Brain class="w-3.5 h-3.5" />
                EF: {{ currentEaseFactor.toFixed(2) }}
              </span>
            </div>

            <div class="flex-1 flex items-center justify-center">
              <div
                class="markdown-body w-full text-center text-lg sm:text-xl"
                v-html="frontHtml"
              />
            </div>

            <div class="text-center text-sm text-slate-400 mt-4 flex items-center justify-center gap-2">
              <RotateCcw class="w-4 h-4 animate-pulse" />
              点击或按空格键显示答案
            </div>
          </div>

          <div
            class="absolute inset-0 backface-hidden rotate-y-180 bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 p-8 flex flex-col overflow-hidden"
          >
            <div class="flex items-center justify-between mb-4">
              <span class="text-xs text-slate-400 font-medium">答案</span>
            </div>

            <div class="flex-1 flex items-center justify-center overflow-y-auto">
              <div
                class="markdown-body w-full text-center text-lg sm:text-xl"
                v-html="backHtml"
              />
            </div>
          </div>
        </div>
      </div>

      <div
        class="mt-8 grid grid-cols-4 gap-3 transition-all duration-300"
        :class="isFlipped ? 'opacity-100 translate-y-0' : 'opacity-50 pointer-events-none translate-y-4'"
      >
        <button
          class="group flex flex-col items-center gap-1 p-4 rounded-2xl border-2 border-red-200 dark:border-red-800/50 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all"
          :class="isFlipped ? '' : 'grayscale'"
          @click.stop="handleReviewGrade(1)"
        >
          <span class="font-bold text-red-500 text-lg">1</span>
          <span class="text-sm font-medium text-red-600 dark:text-red-400">重看</span>
          <span class="text-xs text-slate-400">{{ formatIntervalLabel(1) }}</span>
        </button>

        <button
          class="group flex flex-col items-center gap-1 p-4 rounded-2xl border-2 border-orange-200 dark:border-orange-800/50 hover:bg-orange-50 dark:hover:bg-orange-900/20 transition-all"
          :class="isFlipped ? '' : 'grayscale'"
          @click.stop="handleReviewGrade(2)"
        >
          <span class="font-bold text-orange-500 text-lg">2</span>
          <span class="text-sm font-medium text-orange-600 dark:text-orange-400">困难</span>
          <span class="text-xs text-slate-400">{{ formatIntervalLabel(2) }}</span>
        </button>

        <button
          class="group flex flex-col items-center gap-1 p-4 rounded-2xl border-2 border-green-200 dark:border-green-800/50 hover:bg-green-50 dark:hover:bg-green-900/20 transition-all"
          :class="isFlipped ? '' : 'grayscale'"
          @click.stop="handleReviewGrade(3)"
        >
          <span class="font-bold text-green-500 text-lg">3</span>
          <span class="text-sm font-medium text-green-600 dark:text-green-400">良好</span>
          <span class="text-xs text-slate-400">{{ formatIntervalLabel(3) }}</span>
        </button>

        <button
          class="group flex flex-col items-center gap-1 p-4 rounded-2xl border-2 border-blue-200 dark:border-blue-800/50 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all"
          :class="isFlipped ? '' : 'grayscale'"
          @click.stop="handleReviewGrade(4)"
        >
          <span class="font-bold text-blue-500 text-lg">4</span>
          <span class="text-sm font-medium text-blue-600 dark:text-blue-400">简单</span>
          <span class="text-xs text-slate-400">{{ formatIntervalLabel(4) }}</span>
        </button>
      </div>

      <p v-if="!isFlipped" class="text-center text-xs text-slate-400 mt-6">
        提示：翻面后才能评分 · 快捷键 1/2/3/4
      </p>
    </div>

    <div v-else-if="showSummary" class="max-w-2xl mx-auto">
      <div class="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xl p-8 text-center">
        <div class="w-24 h-24 mx-auto mb-6 rounded-full bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center">
          <Trophy class="w-12 h-12 text-white" />
        </div>

        <h2 class="text-3xl font-bold mb-2">复习完成！</h2>
        <p class="text-slate-500 dark:text-slate-400 mb-8">
          你今天又向目标前进了一步
        </p>

        <div class="grid grid-cols-3 gap-4 mb-8">
          <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-700/50">
            <p class="text-xs text-slate-500 dark:text-slate-400 mb-1">复习总数</p>
            <p class="text-2xl font-bold">{{ currentIndex }}</p>
          </div>
          <div class="p-4 rounded-2xl bg-green-50 dark:bg-green-900/20">
            <p class="text-xs text-green-600 dark:text-green-400 mb-1">答对</p>
            <p class="text-2xl font-bold text-green-600 dark:text-green-400">{{ sessionCorrect }}</p>
          </div>
          <div class="p-4 rounded-2xl bg-orange-50 dark:bg-orange-900/20">
            <p class="text-xs text-orange-600 dark:text-orange-400 mb-1">正确率</p>
            <p class="text-2xl font-bold text-orange-600 dark:text-orange-400">
              {{ currentIndex > 0 ? Math.round((sessionCorrect / currentIndex) * 100) : 0 }}%
            </p>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            class="px-6 py-2.5 bg-white dark:bg-slate-700 hover:bg-slate-50 dark:hover:bg-slate-600 border border-slate-200 dark:border-slate-600 rounded-xl font-medium transition-colors"
            @click="router.push('/')"
          >
            返回仪表盘
          </button>
          <button
            v-if="cardStore.todayDueCards.length > 0"
            class="px-6 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl font-medium transition-colors flex items-center gap-2 justify-center"
            @click="initSession"
          >
            <Shuffle class="w-5 h-5" />
            继续复习
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
