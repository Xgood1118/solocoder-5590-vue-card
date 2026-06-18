<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  Plus,
  PlayCircle,
  MoreVertical,
  Edit2,
  Trash2,
  Upload,
  Layout,
  FolderKanban,
  Search,
  ImagePlus,
} from 'lucide-vue-next'
import { useDeckStore } from '@/stores/deck'
import { useCardStore } from '@/stores/card'
import type { Deck } from '@/types'

const router = useRouter()
const deckStore = useDeckStore()
const cardStore = useCardStore()

const searchQuery = ref('')
const showCreateModal = ref(false)
const editingDeck = ref<Deck | null>(null)
const menuOpenDeckId = ref<string | null>(null)

const form = ref({
  name: '',
  description: '',
  coverImage: '',
})

const filteredDecks = computed(() => {
  const query = searchQuery.value.toLowerCase().trim()
  const decks = deckStore.sortedDecks
  if (!query) return decks
  return decks.filter(
    d =>
      d.name.toLowerCase().includes(query) ||
      d.description.toLowerCase().includes(query)
  )
})

const deckCounts = computed(() => cardStore.getDeckCardCounts())

function openCreateModal() {
  editingDeck.value = null
  form.value = { name: '', description: '', coverImage: '' }
  showCreateModal.value = true
}

function openEditModal(deck: Deck) {
  editingDeck.value = deck
  form.value = {
    name: deck.name,
    description: deck.description,
    coverImage: deck.coverImage || '',
  }
  showCreateModal.value = true
}

async function handleSubmit() {
  if (!form.value.name.trim()) return

  if (editingDeck.value) {
    await deckStore.updateDeck(editingDeck.value.id, {
      name: form.value.name.trim(),
      description: form.value.description.trim(),
      coverImage: form.value.coverImage || undefined,
    })
  } else {
    const deck = await deckStore.createDeck({
      name: form.value.name.trim(),
      description: form.value.description.trim(),
      coverImage: form.value.coverImage || undefined,
    })
    router.push(`/decks/${deck.id}`)
  }

  showCreateModal.value = false
}

async function handleDelete(deckId: string) {
  if (!confirm('确定要删除这个卡组吗？所有卡片和复习记录都会被删除。')) return

  await cardStore.deleteCardsByDeck(deckId)
  await deckStore.deleteDeck(deckId)
  menuOpenDeckId.value = null
}

function handleCoverUpload(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  const reader = new FileReader()
  reader.onload = ev => {
    form.value.coverImage = ev.target?.result as string
  }
  reader.readAsDataURL(file)
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
      <div class="relative flex-1 max-w-md">
        <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="搜索卡组..."
          class="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition"
        />
      </div>
      <button
        class="flex items-center gap-2 px-5 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl font-medium transition-colors shadow-sm hover:shadow"
        @click="openCreateModal"
      >
        <Plus class="w-5 h-5" />
        新建卡组
      </button>
    </div>

    <div v-if="filteredDecks.length === 0" class="text-center py-16">
      <div class="w-20 h-20 mx-auto mb-4 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
        <FolderKanban class="w-10 h-10 text-slate-400" />
      </div>
      <h3 class="text-lg font-semibold mb-2">
        {{ searchQuery ? '没有找到匹配的卡组' : '还没有卡组' }}
      </h3>
      <p class="text-slate-500 dark:text-slate-400 mb-6">
        {{ searchQuery ? '试试其他关键词' : '创建你的第一个卡组，开始记忆之旅' }}
      </p>
      <button
        v-if="!searchQuery"
        class="inline-flex items-center gap-2 px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-xl transition-colors"
        @click="openCreateModal"
      >
        <Plus class="w-4 h-4" />
        创建卡组
      </button>
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      <div
        v-for="deck in filteredDecks"
        :key="deck.id"
        class="group bg-white dark:bg-slate-800 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-lg transition-all cursor-pointer relative"
        @click="router.push(`/decks/${deck.id}`)"
      >
        <div
          v-if="deck.coverImage"
          class="h-32 bg-cover bg-center"
          :style="{ backgroundImage: `url(${deck.coverImage})` }"
        />
        <div v-else class="h-32 bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center">
          <Layout class="w-12 h-12 text-white/50" />
        </div>

        <div class="p-5">
          <div class="flex items-start justify-between mb-3">
            <h3 class="font-semibold text-lg group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
              {{ deck.name }}
            </h3>
            <div class="relative">
              <button
                class="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 opacity-0 group-hover:opacity-100 transition-opacity"
                @click.stop="menuOpenDeckId = menuOpenDeckId === deck.id ? null : deck.id"
              >
                <MoreVertical class="w-5 h-5" />
              </button>
              <div
                v-if="menuOpenDeckId === deck.id"
                class="absolute right-0 top-full mt-1 w-40 bg-white dark:bg-slate-700 rounded-xl shadow-lg border border-slate-200 dark:border-slate-600 py-2 z-10"
              >
                <button
                  class="w-full px-4 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-600 flex items-center gap-2"
                  @click.stop="openEditModal(deck)"
                >
                  <Edit2 class="w-4 h-4" /> 编辑
                </button>
                <button
                  class="w-full px-4 py-2 text-left text-sm hover:bg-red-50 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400 flex items-center gap-2"
                  @click.stop="handleDelete(deck.id)"
                >
                  <Trash2 class="w-4 h-4" /> 删除
                </button>
              </div>
            </div>
          </div>

          <p
            v-if="deck.description"
            class="text-sm text-slate-500 dark:text-slate-400 mb-4 line-clamp-2"
          >
            {{ deck.description }}
          </p>
          <p v-else class="text-sm text-slate-400 dark:text-slate-500 mb-4 italic">
            暂无描述
          </p>

          <div class="flex items-center justify-between">
            <div class="flex items-center gap-4 text-xs">
              <span class="flex items-center gap-1 text-slate-500">
                <Layout class="w-3.5 h-3.5" />
                {{ deckCounts[deck.id]?.total || 0 }}
              </span>
              <span
                v-if="(deckCounts[deck.id]?.due || 0) > 0"
                class="text-orange-500 font-medium"
              >
                {{ deckCounts[deck.id]?.due }} 待复习
              </span>
            </div>
            <button
              v-if="(deckCounts[deck.id]?.due || 0) > 0"
              class="flex items-center gap-1 px-3 py-1.5 text-sm bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 rounded-lg hover:bg-primary-100 dark:hover:bg-primary-900/50 transition-colors"
              @click.stop="router.push(`/review/${deck.id}`)"
            >
              <PlayCircle class="w-4 h-4" />
              复习
            </button>
            <button
              v-else
              class="flex items-center gap-1 px-3 py-1.5 text-sm text-slate-500 border border-slate-200 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              @click.stop="router.push(`/decks/${deck.id}`)"
            >
              <Upload class="w-4 h-4" />
              添加
            </button>
          </div>
        </div>
      </div>
    </div>

    <div
      v-if="showCreateModal"
      class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      @click.self="showCreateModal = false"
    >
      <div class="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-lg shadow-xl animate-slide-up">
        <div class="p-6 border-b border-slate-200 dark:border-slate-700">
          <h3 class="text-xl font-semibold">
            {{ editingDeck ? '编辑卡组' : '新建卡组' }}
          </h3>
        </div>

        <div class="p-6 space-y-4">
          <div>
            <label class="block text-sm font-medium mb-1.5">卡组名称</label>
            <input
              v-model="form.name"
              type="text"
              class="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              placeholder="例如：英语四级词汇"
            />
          </div>

          <div>
            <label class="block text-sm font-medium mb-1.5">描述</label>
            <textarea
              v-model="form.description"
              rows="3"
              class="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 resize-none"
              placeholder="简单描述一下这个卡组的内容..."
            />
          </div>

          <div>
            <label class="block text-sm font-medium mb-1.5">封面图片（可选）</label>
            <div
              v-if="form.coverImage"
              class="relative h-32 rounded-xl overflow-hidden mb-2 bg-slate-100"
            >
              <img :src="form.coverImage" class="w-full h-full object-cover" />
              <button
                class="absolute top-2 right-2 p-1.5 bg-black/50 hover:bg-black/70 text-white rounded-lg transition"
                @click="form.coverImage = ''"
              >
                <Trash2 class="w-4 h-4" />
              </button>
            </div>
            <label class="flex items-center justify-center gap-2 w-full py-8 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl cursor-pointer hover:border-primary-500 hover:bg-primary-50 dark:hover:bg-primary-900/10 transition">
              <ImagePlus class="w-5 h-5 text-slate-400" />
              <span class="text-sm text-slate-500">点击上传图片</span>
              <input type="file" accept="image/*" class="hidden" @change="handleCoverUpload" />
            </label>
          </div>
        </div>

        <div class="p-6 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3">
          <button
            class="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            @click="showCreateModal = false"
          >
            取消
          </button>
          <button
            class="px-5 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-600 text-white font-medium transition-colors disabled:opacity-50"
            :disabled="!form.name.trim()"
            @click="handleSubmit"
          >
            {{ editingDeck ? '保存' : '创建' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
