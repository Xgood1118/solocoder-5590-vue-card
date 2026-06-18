<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  Upload,
  FileText,
  FileSpreadsheet,
  Database,
  CheckCircle,
  AlertCircle,
  Loader2,
} from 'lucide-vue-next'
import { useDeckStore } from '@/stores/deck'
import { useCardStore } from '@/stores/card'
import { parseImportFile, detectFormat } from '@/lib/import'
import type { ImportCardData } from '@/types'

const route = useRoute()
const router = useRouter()
const deckStore = useDeckStore()
const cardStore = useCardStore()

const deckId = computed(() => route.params.deckId as string)
const deck = computed(() => deckStore.getDeck(deckId.value))

const isDragging = ref(false)
const selectedFile = ref<File | null>(null)
const parsing = ref(false)
const previewData = ref<ImportCardData[]>([])
const parseError = ref('')
const importing = ref(false)
const importResult = ref<{ count: number } | null>(null)

const formatInfo = computed(() => {
  if (!selectedFile.value) return null
  const format = detectFormat(selectedFile.value.name)
  switch (format) {
    case 'apkg':
      return { name: 'Anki 卡组', icon: Database, color: 'text-purple-500' }
    case 'csv':
      return { name: 'CSV 表格', icon: FileSpreadsheet, color: 'text-green-500' }
    case 'tsv':
    default:
      return { name: 'TSV 制表符分隔', icon: FileText, color: 'text-blue-500' }
  }
})

function handleDragOver(e: DragEvent) {
  e.preventDefault()
  isDragging.value = true
}

function handleDragLeave() {
  isDragging.value = false
}

function handleDrop(e: DragEvent) {
  e.preventDefault()
  isDragging.value = false
  const files = e.dataTransfer?.files
  if (files && files.length > 0) {
    handleFileSelect(files[0])
  }
}

function handleFileInput(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) {
    handleFileSelect(file)
  }
}

async function handleFileSelect(file: File) {
  selectedFile.value = file
  parseError.value = ''
  previewData.value = []
  importing.value = false
  importResult.value = null

  parsing.value = true
  try {
    const data = await parseImportFile(file)
    previewData.value = data
    if (data.length === 0) {
      parseError.value = '文件中没有找到有效卡片'
    }
  } catch (err) {
    console.error(err)
    parseError.value = '解析文件失败，请检查文件格式是否正确'
  } finally {
    parsing.value = false
  }
}

async function handleImport() {
  if (previewData.value.length === 0) return

  importing.value = true
  try {
    const count = await cardStore.importCards(deckId.value, previewData.value)
    importResult.value = { count }
  } catch (err) {
    console.error(err)
    parseError.value = '导入失败，请重试'
  } finally {
    importing.value = false
  }
}

function resetImport() {
  selectedFile.value = null
  previewData.value = []
  parseError.value = ''
  importResult.value = null
}
</script>

<template>
  <div class="space-y-6 max-w-4xl mx-auto">
    <div class="flex items-center gap-4">
      <button
        class="p-2 rounded-xl hover:bg-white dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors"
        @click="router.back()"
      >
        <ArrowLeft class="w-5 h-5" />
      </button>
      <div class="flex-1 min-w-0">
        <h1 class="text-xl font-bold">批量导入</h1>
        <p v-if="deck" class="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          导入到：{{ deck.name }}
        </p>
      </div>
    </div>

    <div
      v-if="!selectedFile || importResult"
      class="relative"
      :class="{ 'opacity-50 pointer-events-none': importing }"
      @dragover="handleDragOver"
      @dragleave="handleDragLeave"
      @drop="handleDrop"
    >
      <label
        class="flex flex-col items-center justify-center w-full py-20 border-2 border-dashed rounded-3xl cursor-pointer transition-all"
        :class="
          isDragging
            ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/10 scale-[1.01]'
            : 'border-slate-300 dark:border-slate-600 hover:border-primary-400 hover:bg-slate-50 dark:hover:bg-slate-800'
        "
      >
        <div
          class="w-16 h-16 mb-4 rounded-2xl flex items-center justify-center transition-all"
          :class="
            isDragging
              ? 'bg-primary-500 scale-110'
              : 'bg-slate-100 dark:bg-slate-700'
          "
        >
          <Upload
            class="w-8 h-8 transition-colors"
            :class="isDragging ? 'text-white' : 'text-slate-400'"
          />
        </div>

        <p class="text-lg font-semibold mb-1">
          {{ isDragging ? '释放以上传文件' : '拖拽文件到此处' }}
        </p>
        <p class="text-sm text-slate-500 dark:text-slate-400 mb-6">
          或点击选择文件，支持 .tsv / .csv / .apkg
        </p>

        <button
          class="px-6 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl font-medium transition-colors"
          type="button"
        >
          选择文件
        </button>

        <input
          type="file"
          class="hidden"
          accept=".tsv,.csv,.apkg,.txt"
          @change="handleFileInput"
        />
      </label>
    </div>

    <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
      <h3 class="font-semibold mb-4">支持的格式说明</h3>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
          <div class="flex items-center gap-2 mb-2">
            <FileText class="w-5 h-5 text-blue-500" />
            <span class="font-medium">TSV</span>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            两列格式：正面[Tab]反面
            <br />第三列可选：标签（逗号分隔）
          </p>
        </div>
        <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
          <div class="flex items-center gap-2 mb-2">
            <FileSpreadsheet class="w-5 h-5 text-green-500" />
            <span class="font-medium">CSV</span>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            带表头：front, back, tags
            <br />支持中英文列名
          </p>
        </div>
        <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
          <div class="flex items-center gap-2 mb-2">
            <Database class="w-5 h-5 text-purple-500" />
            <span class="font-medium">Anki .apkg</span>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Anki 导出的卡组文件
            <br />自动提取 notes
          </p>
        </div>
      </div>
    </div>

    <div
      v-if="selectedFile && parsing"
      class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-8 text-center"
    >
      <Loader2 class="w-10 h-10 mx-auto mb-4 text-primary-500 animate-spin" />
      <p class="font-medium">正在解析文件...</p>
    </div>

    <div v-else-if="selectedFile && parseError" class="space-y-4">
      <div class="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50 rounded-2xl p-5 flex items-start gap-4">
        <AlertCircle class="w-6 h-6 text-red-500 flex-shrink-0 mt-0.5" />
        <div>
          <p class="font-medium text-red-700 dark:text-red-400">解析失败</p>
          <p class="text-sm text-red-600 dark:text-red-300 mt-1">{{ parseError }}</p>
        </div>
      </div>
      <button
        class="px-5 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl font-medium transition-colors"
        @click="resetImport"
      >
        重新选择文件
      </button>
    </div>

    <div v-else-if="selectedFile && previewData.length > 0 && !importResult" class="space-y-4">
      <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div class="p-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div
              v-if="formatInfo"
              class="p-2 rounded-xl bg-slate-100 dark:bg-slate-700"
            >
              <component :is="formatInfo.icon" :class="`w-5 h-5 ${formatInfo.color}`" />
            </div>
            <div>
              <p class="font-medium">{{ selectedFile.name }}</p>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                {{ formatInfo?.name }} · {{ (selectedFile.size / 1024).toFixed(1) }} KB
              </p>
            </div>
          </div>
          <div class="flex items-center gap-2 text-sm">
            <CheckCircle class="w-5 h-5 text-green-500" />
            <span class="font-medium text-green-600 dark:text-green-400">
              发现 {{ previewData.length }} 张卡片
            </span>
          </div>
        </div>

        <div class="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700">
          <div
            v-for="(item, index) in previewData.slice(0, 50)"
            :key="index"
            class="p-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
          >
            <div class="flex gap-4 text-sm">
              <span class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-xs font-medium text-slate-500 flex-shrink-0">
                {{ index + 1 }}
              </span>
              <div class="flex-1 min-w-0 grid grid-cols-2 gap-4">
                <div>
                  <p class="text-xs text-slate-400 mb-0.5">正面</p>
                  <p class="line-clamp-2">{{ item.front }}</p>
                </div>
                <div class="text-slate-600 dark:text-slate-300">
                  <p class="text-xs text-slate-400 mb-0.5">反面</p>
                  <p class="line-clamp-2">{{ item.back }}</p>
                </div>
              </div>
            </div>
            <div
              v-if="item.tags && item.tags.length > 0"
              class="flex gap-1.5 mt-2 ml-12"
            >
              <span
                v-for="tag in item.tags"
                :key="tag"
                class="text-xs px-2 py-0.5 bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 rounded-full"
              >
                {{ tag }}
              </span>
            </div>
          </div>
          <div v-if="previewData.length > 50" class="p-4 text-center text-sm text-slate-500">
            还有 {{ previewData.length - 50 }} 张卡片未显示...
          </div>
        </div>
      </div>

      <div class="flex justify-end gap-3">
        <button
          class="px-5 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl font-medium transition-colors"
          @click="resetImport"
        >
          取消
        </button>
        <button
          class="flex items-center gap-2 px-6 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl font-medium transition-colors disabled:opacity-50"
          :disabled="importing"
          @click="handleImport"
        >
          <Loader2 v-if="importing" class="w-5 h-5 animate-spin" />
          <Upload v-else class="w-5 h-5" />
          {{ importing ? '导入中...' : `导入 ${previewData.length} 张卡片` }}
        </button>
      </div>
    </div>

    <div
      v-else-if="importResult"
      class="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800/50 rounded-3xl p-10 text-center"
    >
      <div class="w-20 h-20 mx-auto mb-6 rounded-full bg-green-100 dark:bg-green-900/50 flex items-center justify-center">
        <CheckCircle class="w-10 h-10 text-green-500" />
      </div>
      <h2 class="text-2xl font-bold mb-2 text-green-700 dark:text-green-400">
        导入成功！
      </h2>
      <p class="text-green-600 dark:text-green-300 mb-8">
        已成功导入 {{ importResult.count }} 张卡片到「{{ deck?.name }}」
      </p>
      <div class="flex flex-col sm:flex-row gap-3 justify-center">
        <button
          class="px-6 py-2.5 bg-white dark:bg-slate-700 hover:bg-slate-50 dark:hover:bg-slate-600 border border-slate-200 dark:border-slate-600 rounded-xl font-medium transition-colors"
          @click="resetImport"
        >
          继续导入
        </button>
        <button
          class="px-6 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl font-medium transition-colors"
          @click="router.push(`/decks/${deckId}`)"
        >
          查看卡组
        </button>
      </div>
    </div>
  </div>
</template>
