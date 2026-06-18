<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  Plus,
  PlayCircle,
  Upload,
  Edit2,
  Trash2,
  Search,
  Download,
  Image,
  MoreVertical,
} from 'lucide-vue-next'
import { useDeckStore } from '@/stores/deck'
import { useCardStore } from '@/stores/card'
import { useStatsStore } from '@/stores/stats'
import { getDateString } from '@/lib/algorithm'
import type { Card } from '@/types'

const route = useRoute()
const router = useRouter()
const deckStore = useDeckStore()
const cardStore = useCardStore()
const statsStore = useStatsStore()

const deckId = computed(() => route.params.id as string)
const deck = computed(() => deckStore.getDeck(deckId.value))
const deckCards = computed(() => cardStore.getCardsByDeck(deckId.value))
const deckCounts = computed(() => cardStore.getDeckCardCounts()[deckId.value] || { total: 0, due: 0, new: 0 })

const searchQuery = ref('')
const editingCard = ref<Card | null>(null)
const showEditModal = ref(false)
const menuOpenCardId = ref<string | null>(null)

const filteredCards = computed(() => {
  const q = searchQuery.value.toLowerCase().trim()
  if (!q) return deckCards.value
  return deckCards.value.filter(
    c =>
      c.front.toLowerCase().includes(q) ||
      c.back.toLowerCase().includes(q) ||
      c.tags.some(t => t.toLowerCase().includes(q))
  )
})

const cardForm = ref({ front: '', back: '', tags: '' })

function formatDate(ts: number | null): string {
  if (!ts) return '从未复习'
  const d = new Date(ts)
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`
}

function formatInterval(days: number): string {
  if (days === 0) return '今天'
  if (days === 1) return '明天'
  if (days < 7) return `${days}天`
  if (days < 30) return `${Math.floor(days / 7)}周`
  if (days < 365) return `${Math.floor(days / 30)}月`
  return `${Math.floor(days / 365)}年`
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'new': return 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
    case 'learning': return 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
    case 'relearning': return 'bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400'
    case 'review': return 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400'
    default: return 'bg-slate-100 dark:bg-slate-700'
  }
}

function statusLabel(status: string): string {
  switch (status) {
    case 'new': return '新卡'
    case 'learning': return '学习中'
    case 'relearning': return '再学习'
    case 'review': return '复习'
    default: return status
  }
}

function openNewCardModal() {
  editingCard.value = null
  cardForm.value = { front: '', back: '', tags: '' }
  showEditModal.value = true
}

function openEditCardModal(card: Card) {
  editingCard.value = card
  cardForm.value = {
    front: card.front,
    back: card.back,
    tags: card.tags.join(', '),
  }
  showEditModal.value = true
}

async function handleCardSubmit() {
  if (!cardForm.value.front.trim() || !cardForm.value.back.trim()) return

  const tags = cardForm.value.tags
    .split(',')
    .map(t => t.trim())
    .filter(Boolean)

  if (editingCard.value) {
    await cardStore.updateCard(editingCard.value.id, {
      front: cardForm.value.front.trim(),
      back: cardForm.value.back.trim(),
      tags,
    })
  } else {
    await cardStore.createCard({
      deckId: deckId.value,
      front: cardForm.value.front.trim(),
      back: cardForm.value.back.trim(),
      tags,
    })
  }

  showEditModal.value = false
}

async function handleDeleteCard(cardId: string) {
  if (!confirm('确定删除这张卡片？')) return
  await cardStore.deleteCard(cardId)
  menuOpenCardId.value = null
}

function exportDeckBackup() {
  const data = statsStore.exportDeckData(deckId.value)
  const blob = new Blob([data], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${deck.value?.name || 'deck'}-backup-${getDateString(Date.now())}.json`
  a.click()
  URL.revokeObjectURL(url)
}

watch(showEditModal, (val) => {
  if (!val) menuOpenCardId.value = null
})
</script>

<template>
  <div v-if="deck" class="space-y-6">
    <div class="flex items-center gap-4">
      <button
        class="p-2 rounded-xl hover:bg-white dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors"
        @click="router.push('/decks')"
      >
        <ArrowLeft class="w-5 h-5" />
      </button>
      <div class="flex-1 min-w-0">
        <h1 class="text-2xl font-bold truncate">{{ deck.name }}</h1>
        <p v-if="deck.description" class="text-sm text-slate-500 dark:text-slate-400 mt-1">
          {{ deck.description }}
        </p>
      </div>
    </div>

    <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
      <div class="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
        <p class="text-xs text-slate-500 dark:text-slate-400">卡片总数</p>
        <p class="text-2xl font-bold mt-1">{{ deckCounts.total }}</p>
      </div>
      <div class="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
        <p class="text-xs text-slate-500 dark:text-slate-400">待复习</p>
        <p class="text-2xl font-bold mt-1 text-orange-500">{{ deckCounts.due }}</p>
      </div>
      <div class="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
        <p class="text-xs text-slate-500 dark:text-slate-400">新卡</p>
        <p class="text-2xl font-bold mt-1 text-green-500">{{ deckCounts.new }}</p>
      </div>
      <div class="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
        <p class="text-xs text-slate-500 dark:text-slate-400">已学</p>
        <p class="text-2xl font-bold mt-1 text-blue-500">
          {{ deckCounts.total - deckCounts.new }}
        </p>
      </div>
    </div>

    <div class="flex flex-wrap gap-3">
      <button
        class="flex items-center gap-2 px-4 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl font-medium transition-colors disabled:opacity-50"
        :disabled="deckCounts.due === 0"
        @click="router.push(`/review/${deckId}`)"
      >
        <PlayCircle class="w-5 h-5" />
        开始复习
      </button>
      <button
        class="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl font-medium transition-colors"
        @click="openNewCardModal"
      >
        <Plus class="w-5 h-5" />
        新建卡片
      </button>
      <button
        class="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl font-medium transition-colors"
        @click="router.push(`/decks/${deckId}/import`)"
      >
        <Upload class="w-5 h-5" />
        批量导入
      </button>
      <button
        class="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl font-medium transition-colors ml-auto"
        @click="exportDeckBackup"
      >
        <Download class="w-5 h-5" />
        导出备份
      </button>
    </div>

    <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
      <div class="p-4 border-b border-slate-200 dark:border-slate-700">
        <div class="relative max-w-md">
          <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="搜索卡片内容、标签..."
            class="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition"
          />
        </div>
      </div>

      <div v-if="filteredCards.length === 0" class="p-12 text-center">
        <div class="w-16 h-16 mx-auto mb-4 rounded-2xl bg-slate-100 dark:bg-slate-700 flex items-center justify-center">
          <Image class="w-8 h-8 text-slate-400" />
        </div>
        <h3 class="font-medium mb-2">
          {{ searchQuery ? '没有找到匹配的卡片' : '还没有卡片' }}
        </h3>
        <p class="text-sm text-slate-500 dark:text-slate-400 mb-4">
          {{ searchQuery ? '试试其他关键词' : '添加你的第一张卡片' }}
        </p>
        <button
          v-if="!searchQuery"
          class="inline-flex items-center gap-2 px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-xl transition-colors text-sm"
          @click="openNewCardModal"
        >
          <Plus class="w-4 h-4" />
          新建卡片
        </button>
      </div>

      <div v-else class="divide-y divide-slate-100 dark:divide-slate-700">
        <div
          v-for="card in filteredCards"
          :key="card.id"
          class="p-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors group"
        >
          <div class="flex items-start gap-4">
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2 mb-2">
                <span
                  class="text-xs px-2 py-0.5 rounded-full font-medium"
                  :class="statusBadgeClass(card.status)"
                >
                  {{ statusLabel(card.status) }}
                </span>
                <span
                  v-if="card.status !== 'new'"
                  class="text-xs text-slate-500"
                  :title="`下次复习: ${formatDate(card.dueDate)}`"
                >
                  下次: {{ formatDate(card.dueDate) }}
                  <span class="text-slate-400">
                    ({{ formatInterval(Math.ceil((card.dueDate - Date.now()) / (24 * 60 * 60 * 1000))) }})
                  </span>
                </span>
                <span
                  v-for="tag in card.tags"
                  :key="tag"
                  class="text-xs px-2 py-0.5 bg-slate-100 dark:bg-slate-700 rounded-full"
                >
                  {{ tag }}
                </span>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div class="text-sm">
                  <div class="text-xs text-slate-400 mb-1">正面</div>
                  <p class="line-clamp-2">{{ card.front }}</p>
                </div>
                <div class="text-sm text-slate-600 dark:text-slate-300">
                  <div class="text-xs text-slate-400 mb-1">反面</div>
                  <p class="line-clamp-2">{{ card.back }}</p>
                </div>
              </div>
            </div>

            <div class="relative flex-shrink-0">
              <button
                class="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 opacity-0 group-hover:opacity-100 transition-opacity"
                @click="menuOpenCardId = menuOpenCardId === card.id ? null : card.id"
              >
                <MoreVertical class="w-5 h-5" />
              </button>
              <div
                v-if="menuOpenCardId === card.id"
                class="absolute right-0 top-full mt-1 w-32 bg-white dark:bg-slate-700 rounded-xl shadow-lg border border-slate-200 dark:border-slate-600 py-2 z-10"
              >
                <button
                  class="w-full px-4 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-600 flex items-center gap-2"
                  @click="openEditCardModal(card)"
                >
                  <Edit2 class="w-4 h-4" /> 编辑
                </button>
                <button
                  class="w-full px-4 py-2 text-left text-sm hover:bg-red-50 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400 flex items-center gap-2"
                  @click="handleDeleteCard(card.id)"
                >
                  <Trash2 class="w-4 h-4" /> 删除
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div
      v-if="showEditModal"
      class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      @click.self="showEditModal = false"
    >
      <div class="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-2xl shadow-xl animate-slide-up">
        <div class="p-6 border-b border-slate-200 dark:border-slate-700">
          <h3 class="text-xl font-semibold">
            {{ editingCard ? '编辑卡片' : '新建卡片' }}
          </h3>
        </div>

        <div class="p-6 space-y-4">
          <div>
            <label class="block text-sm font-medium mb-1.5">正面（问题）</label>
            <textarea
              v-model="cardForm.front"
              rows="4"
              class="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 resize-none font-mono text-sm"
              placeholder="支持 Markdown 语法..."
            />
          </div>

          <div>
            <label class="block text-sm font-medium mb-1.5">反面（答案）</label>
            <textarea
              v-model="cardForm.back"
              rows="4"
              class="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 resize-none font-mono text-sm"
              placeholder="支持 Markdown 语法..."
            />
          </div>

          <div>
            <label class="block text-sm font-medium mb-1.5">标签（用逗号分隔）</label>
            <input
              v-model="cardForm.tags"
              type="text"
              class="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              placeholder="例如：英语, 四级, 词汇"
            />
          </div>
        </div>

        <div class="p-6 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3">
          <button
            class="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            @click="showEditModal = false"
          >
            取消
          </button>
          <button
            class="px-5 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-600 text-white font-medium transition-colors disabled:opacity-50"
            :disabled="!cardForm.front.trim() || !cardForm.back.trim()"
            @click="handleCardSubmit"
          >
            {{ editingCard ? '保存' : '创建' }}
          </button>
        </div>
      </div>
    </div>
  </div>

  <div v-else class="text-center py-16">
    <p class="text-slate-500">卡组不存在</p>
  </div>
</template>
