import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Deck, Template } from '@/types'
import { getAllFromStore, addToStore, putToStore, deleteFromStore } from '@/lib/db'
import { generateId, createDefaultSM2State, createDefaultFSRSState, getTodayStart } from '@/lib/algorithm'

export const useDeckStore = defineStore('deck', () => {
  const decks = ref<Deck[]>([])
  const templates = ref<Template[]>([])
  const loaded = ref(false)

  const sortedDecks = computed(() =>
    [...decks.value].sort((a, b) => b.updatedAt - a.updatedAt)
  )

  const defaultTemplate = computed(() =>
    templates.value.find(t => t.isDefault) || templates.value[0]
  )

  async function loadDecks() {
    decks.value = await getAllFromStore<Deck>('decks')
    loaded.value = true
  }

  async function loadTemplates() {
    templates.value = await getAllFromStore<Template>('templates')
    if (templates.value.length === 0) {
      const defaultTpl: Template = {
        id: generateId(),
        name: '默认模板',
        frontTemplate: '<div class="text-center p-4"><h1 class="text-2xl font-bold mb-4">{{front}}</h1>{{#cloze}}<div class="mt-4 text-gray-500">{{cloze}}</div>{{/cloze}}</div>',
        backTemplate: '<div class="text-center p-4"><h1 class="text-2xl font-bold mb-4">{{front}}</h1><hr class="my-4" /><div class="text-lg">{{back}}</div></div>',
        isDefault: true,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
      await addToStore('templates', defaultTpl)
      templates.value = [defaultTpl]
    }
  }

  async function loadAll() {
    await Promise.all([loadDecks(), loadTemplates()])
  }

  function getDeck(id: string): Deck | undefined {
    return decks.value.find(d => d.id === id)
  }

  async function createDeck(data: Partial<Deck>): Promise<Deck> {
    const now = Date.now()
    const deck: Deck = {
      id: generateId(),
      name: data.name || '新卡组',
      description: data.description || '',
      coverImage: data.coverImage,
      templateId: data.templateId || defaultTemplate.value?.id || 'default',
      createdAt: now,
      updatedAt: now,
    }
    await addToStore('decks', deck)
    decks.value.push(deck)
    return deck
  }

  async function updateDeck(id: string, data: Partial<Deck>): Promise<Deck | null> {
    const deck = decks.value.find(d => d.id === id)
    if (!deck) return null

    const updated: Deck = {
      ...deck,
      ...data,
      updatedAt: Date.now(),
    }
    await putToStore('decks', updated)
    const index = decks.value.findIndex(d => d.id === id)
    if (index !== -1) decks.value[index] = updated
    return updated
  }

  async function deleteDeck(id: string): Promise<boolean> {
    await deleteFromStore('decks', id)
    decks.value = decks.value.filter(d => d.id !== id)
    return true
  }

  async function createTemplate(data: Partial<Template>): Promise<Template> {
    const now = Date.now()
    const template: Template = {
      id: generateId(),
      name: data.name || '新模板',
      frontTemplate: data.frontTemplate || '{{front}}',
      backTemplate: data.backTemplate || '{{back}}',
      isDefault: false,
      createdAt: now,
      updatedAt: now,
    }
    await addToStore('templates', template)
    templates.value.push(template)
    return template
  }

  async function updateTemplate(id: string, data: Partial<Template>): Promise<Template | null> {
    const tpl = templates.value.find(t => t.id === id)
    if (!tpl) return null

    const updated: Template = {
      ...tpl,
      ...data,
      updatedAt: Date.now(),
    }
    await putToStore('templates', updated)
    const index = templates.value.findIndex(t => t.id === id)
    if (index !== -1) templates.value[index] = updated
    return updated
  }

  async function deleteTemplate(id: string): Promise<boolean> {
    if (templates.value.find(t => t.id === id)?.isDefault) return false
    await deleteFromStore('templates', id)
    templates.value = templates.value.filter(t => t.id !== id)
    return true
  }

  function getTemplate(id: string): Template | undefined {
    return templates.value.find(t => t.id === id) || defaultTemplate.value
  }

  return {
    decks,
    templates,
    loaded,
    sortedDecks,
    defaultTemplate,
    loadAll,
    loadDecks,
    loadTemplates,
    getDeck,
    createDeck,
    updateDeck,
    deleteDeck,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    getTemplate,
  }
})
