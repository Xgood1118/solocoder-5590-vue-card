<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  Eye,
  Save,
  ImagePlus,
  Trash2,
  FileText,
} from 'lucide-vue-next'
import { useCardStore } from '@/stores/card'
import { useDeckStore } from '@/stores/deck'
import { renderMarkdown, renderCardSide } from '@/lib/markdown'
import type { Card } from '@/types'

const route = useRoute()
const router = useRouter()
const cardStore = useCardStore()
const deckStore = useDeckStore()

const deckId = computed(() => route.params.deckId as string)
const cardId = computed(() => route.params.cardId as string | undefined)
const isEditing = computed(() => !!cardId.value)
const deck = computed(() => deckStore.getDeck(deckId.value))
const card = computed(() => cardId.value ? cardStore.getCard(cardId.value) : null)

const front = ref('')
const back = ref('')
const cloze = ref('')
const coverImage = ref('')
const tagsInput = ref('')
const previewMode = ref<'edit' | 'preview'>('edit')
const showPreview = ref(false)

const frontPreview = computed(() => renderMarkdown(front.value))
const backPreview = computed(() => renderMarkdown(back.value))

const templateFrontHtml = computed(() => {
  const template = deckStore.getTemplate(deck.value?.templateId || '')
  return renderCardSide(template?.frontTemplate || '{{front}}', front.value, back.value, cloze.value)
})

const templateBackHtml = computed(() => {
  const template = deckStore.getTemplate(deck.value?.templateId || '')
  return renderCardSide(template?.backTemplate || '{{back}}', front.value, back.value, cloze.value)
})

onMounted(() => {
  if (isEditing.value && card.value) {
    front.value = card.value.front
    back.value = card.value.back
    cloze.value = card.value.cloze || ''
    coverImage.value = card.value.coverImage || ''
    tagsInput.value = card.value.tags.join(', ')
  }
})

function handleCoverUpload(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  const reader = new FileReader()
  reader.onload = ev => {
    coverImage.value = ev.target?.result as string
  }
  reader.readAsDataURL(file)
}

async function handlePaste(e: ClipboardEvent) {
  const items = e.clipboardData?.items
  if (!items) return

  for (const item of items) {
    if (item.type.startsWith('image/')) {
      e.preventDefault()
      const file = item.getAsFile()
      if (file) {
        const reader = new FileReader()
        reader.onload = ev => {
          coverImage.value = ev.target?.result as string
        }
        reader.readAsDataURL(file)
      }
    }
  }
}

async function handleSave() {
  if (!front.value.trim() || !back.value.trim()) return

  const tags = tagsInput.value
    .split(',')
    .map(t => t.trim())
    .filter(Boolean)

  const data = {
    deckId: deckId.value,
    front: front.value.trim(),
    back: back.value.trim(),
    cloze: cloze.value.trim() || undefined,
    coverImage: coverImage.value || undefined,
    tags,
  }

  if (isEditing.value && cardId.value) {
    await cardStore.updateCard(cardId.value, data as Partial<Card>)
  } else {
    await cardStore.createCard(data)
  }

  router.push(`/decks/${deckId.value}`)
}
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
          {{ isEditing ? '编辑卡片' : '新建卡片' }}
        </h1>
        <p v-if="deck" class="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          卡组：{{ deck.name }}
        </p>
      </div>

      <div class="flex items-center gap-2">
        <div class="hidden sm:flex bg-slate-100 dark:bg-slate-700 rounded-xl p-1">
          <button
            class="px-3 py-1.5 text-sm rounded-lg transition-colors"
            :class="previewMode === 'edit' ? 'bg-white dark:bg-slate-800 shadow-sm font-medium' : 'text-slate-500'"
            @click="previewMode = 'edit'"
          >
            编辑
          </button>
          <button
            class="px-3 py-1.5 text-sm rounded-lg transition-colors"
            :class="previewMode === 'preview' ? 'bg-white dark:bg-slate-800 shadow-sm font-medium' : 'text-slate-500'"
            @click="previewMode = 'preview'"
          >
            预览
          </button>
        </div>

        <button
          class="sm:hidden p-2 rounded-xl hover:bg-white dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors"
          @click="showPreview = !showPreview"
        >
          <Eye class="w-5 h-5" />
        </button>

        <button
          class="flex items-center gap-2 px-5 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl font-medium transition-colors disabled:opacity-50"
          :disabled="!front.trim() || !back.trim()"
          @click="handleSave"
        >
          <Save class="w-5 h-5" />
          <span class="hidden sm:inline">保存</span>
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div v-if="previewMode === 'edit' || showPreview" class="space-y-4">
        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
          <div class="flex items-center justify-between mb-3">
            <label class="text-sm font-medium flex items-center gap-2">
              <FileText class="w-4 h-4 text-primary-500" />
              正面（问题）
            </label>
            <span class="text-xs text-slate-400">支持 Markdown</span>
          </div>
          <textarea
            v-model="front"
            rows="6"
            class="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 resize-none font-mono text-sm transition"
            placeholder="输入卡片正面内容，例如：&#10;# 英语词汇&#10;**serendipity** 的中文意思是什么？"
          />
        </div>

        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
          <div class="flex items-center justify-between mb-3">
            <label class="text-sm font-medium flex items-center gap-2">
              <FileText class="w-4 h-4 text-green-500" />
              反面（答案）
            </label>
            <span class="text-xs text-slate-400">支持 Markdown</span>
          </div>
          <textarea
            v-model="back"
            rows="6"
            class="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 resize-none font-mono text-sm transition"
            placeholder="输入卡片背面内容，例如：&#10;n. 意外发现美好事物的能力&#10;*机缘巧合*"
          />
        </div>

        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
          <label class="text-sm font-medium mb-3 block">标签（逗号分隔）</label>
          <input
            v-model="tagsInput"
            type="text"
            class="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition"
            placeholder="例如：英语, 词汇, 四级"
          />
        </div>

        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
          <label class="text-sm font-medium mb-3 block">封面图片（可选，支持粘贴）</label>
          <div
            v-if="coverImage"
            class="relative h-40 rounded-xl overflow-hidden mb-3 bg-slate-100"
          >
            <img :src="coverImage" class="w-full h-full object-cover" />
            <button
              class="absolute top-2 right-2 p-1.5 bg-black/50 hover:bg-black/70 text-white rounded-lg transition"
              @click="coverImage = ''"
            >
              <Trash2 class="w-4 h-4" />
            </button>
          </div>
          <label
            class="flex items-center justify-center gap-2 w-full py-10 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl cursor-pointer hover:border-primary-500 hover:bg-primary-50 dark:hover:bg-primary-900/10 transition"
            tabindex="0"
            @paste="handlePaste"
          >
            <ImagePlus class="w-6 h-6 text-slate-400" />
            <div class="text-center">
              <p class="text-sm font-medium text-slate-600 dark:text-slate-300">
                点击上传，或在此处粘贴图片
              </p>
              <p class="text-xs text-slate-400 mt-1">支持 JPG/PNG/GIF</p>
            </div>
            <input type="file" accept="image/*" class="hidden" @change="handleCoverUpload" />
          </label>
        </div>
      </div>

      <div v-if="previewMode === 'preview' || showPreview" class="space-y-4">
        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
          <p class="text-sm font-medium mb-3 flex items-center gap-2">
            <Eye class="w-4 h-4 text-primary-500" />
            卡片预览（应用模板）
          </p>

          <div class="space-y-4">
            <div>
              <p class="text-xs text-slate-400 mb-2 font-medium">正面</p>
              <div class="min-h-[180px] p-6 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-200 dark:border-slate-600">
                <div class="markdown-body text-center" v-html="templateFrontHtml || '<p class=\'text-slate-400 italic\'>等待输入...</p>'" />
              </div>
            </div>

            <div>
              <p class="text-xs text-slate-400 mb-2 font-medium">反面</p>
              <div class="min-h-[180px] p-6 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-200 dark:border-slate-600">
                <div class="markdown-body text-center" v-html="templateBackHtml || '<p class=\'text-slate-400 italic\'>等待输入...</p>'" />
              </div>
            </div>
          </div>
        </div>

        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
          <p class="text-sm font-medium mb-3">原始 Markdown 预览</p>
          <div class="grid grid-cols-2 gap-4">
            <div class="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-xl">
              <p class="text-xs text-slate-400 mb-2">正面</p>
              <div class="markdown-body text-sm" v-html="frontPreview || '<p class=\'text-slate-400 italic\'>空</p>'" />
            </div>
            <div class="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-xl">
              <p class="text-xs text-slate-400 mb-2">反面</p>
              <div class="markdown-body text-sm" v-html="backPreview || '<p class=\'text-slate-400 italic\'>空</p>'" />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
