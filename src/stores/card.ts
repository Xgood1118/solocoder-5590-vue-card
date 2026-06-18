import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Card, Grade, SortOrder, ImportCardData } from '@/types'
import { getAllFromStore, addToStore, putToStore, deleteFromStore, getDB, bulkAdd } from '@/lib/db'
import {
  generateId,
  createDefaultSM2State,
  createDefaultFSRSState,
  getTodayStart,
  scheduleCard,
  migrateSM2toFSRS,
  migrateFSRStoSM2,
} from '@/lib/algorithm'
import { useSettingsStore } from './settings'
import { useDeckStore } from './deck'

export const useCardStore = defineStore('card', () => {
  const cards = ref<Card[]>([])
  const loaded = ref(false)

  async function loadCards() {
    cards.value = await getAllFromStore<Card>('cards')
    loaded.value = true
  }

  const todayDueCards = computed(() => {
    const today = getTodayStart()
    return cards.value.filter(c => c.dueDate <= today)
  })

  const newCardsCount = computed(() =>
    cards.value.filter(c => c.status === 'new').length
  )

  const learningCardsCount = computed(() =>
    cards.value.filter(c => c.status === 'learning' || c.status === 'relearning').length
  )

  const reviewCardsCount = computed(() =>
    cards.value.filter(c => c.status === 'review').length
  )

  function getCardsByDeck(deckId: string) {
    return cards.value.filter(c => c.deckId === deckId)
  }

  function getCard(id: string): Card | undefined {
    return cards.value.find(c => c.id === id)
  }

  function getDueCardsByDeck(deckId?: string, sortOrder: SortOrder = 'due'): Card[] {
    const today = getTodayStart()
    let filtered = cards.value.filter(c => {
      const deckMatch = !deckId || c.deckId === deckId
      return deckMatch && c.dueDate <= today
    })

    let newCards = filtered.filter(c => c.status === 'new')
    let dueCards = filtered.filter(c => c.status !== 'new')

    const settingsStore = useSettingsStore()
    const limit = settingsStore.settings.dailyNewCardLimit
    newCards = newCards.slice(0, limit)

    filtered = [...dueCards, ...newCards]

    switch (sortOrder) {
      case 'random':
        return filtered.sort(() => Math.random() - 0.5)
      case 'difficulty':
        return filtered.sort((a, b) => {
          const efA = a.algorithm === 'fsrs' ? Math.max(1.3, (11 - a.fsrs.difficulty) / 2) : a.sm2.easeFactor
          const efB = b.algorithm === 'fsrs' ? Math.max(1.3, (11 - b.fsrs.difficulty) / 2) : b.sm2.easeFactor
          return efA - efB
        })
      case 'due':
      default:
        return filtered.sort((a, b) => {
          const statusOrder = (s: string) => s === 'relearning' ? 0 : s === 'learning' ? 1 : s === 'review' ? 2 : 3
          if (statusOrder(a.status) !== statusOrder(b.status)) {
            return statusOrder(a.status) - statusOrder(b.status)
          }
          return a.dueDate - b.dueDate
        })
    }
  }

  async function createCard(data: {
    deckId: string
    front: string
    back: string
    cloze?: string
    coverImage?: string
    templateId?: string
    tags?: string[]
    dueDate?: number
  }): Promise<Card> {
    const settingsStore = useSettingsStore()
    const deckStore = useDeckStore()
    const now = Date.now()

    const card: Card = {
      id: generateId(),
      deckId: data.deckId,
      front: data.front,
      back: data.back,
      cloze: data.cloze,
      coverImage: data.coverImage,
      templateId: data.templateId || deckStore.getDeck(data.deckId)?.templateId || 'default',
      tags: data.tags || [],
      status: 'new',
      algorithm: settingsStore.settings.algorithm,
      sm2: createDefaultSM2State(),
      fsrs: createDefaultFSRSState(),
      dueDate: data.dueDate ?? now,
      createdAt: now,
      updatedAt: now,
      lastReviewedAt: null,
    }

    await addToStore('cards', card)
    cards.value.push(card)
    return card
  }

  async function updateCard(id: string, data: Partial<Card>): Promise<Card | null> {
    const card = cards.value.find(c => c.id === id)
    if (!card) return null

    const updated: Card = {
      ...card,
      ...data,
      updatedAt: Date.now(),
    }
    await putToStore('cards', updated)
    const index = cards.value.findIndex(c => c.id === id)
    if (index !== -1) cards.value[index] = updated
    return updated
  }

  async function deleteCard(id: string): Promise<boolean> {
    await deleteFromStore('cards', id)
    cards.value = cards.value.filter(c => c.id !== id)
    return true
  }

  async function deleteCardsByDeck(deckId: string): Promise<number> {
    const toDelete = cards.value.filter(c => c.deckId === deckId)
    for (const card of toDelete) {
      await deleteFromStore('cards', card.id)
    }
    cards.value = cards.value.filter(c => c.deckId !== deckId)
    return toDelete.length
  }

  async function reviewCard(
    cardId: string,
    grade: Grade,
    reviewDuration: number = 0
  ): Promise<{ card: Card; previousInterval: number; newInterval: number; previousEase: number; newEase: number } | null> {
    const card = cards.value.find(c => c.id === cardId)
    if (!card) return null

    const settingsStore = useSettingsStore()
    const previousInterval = card.sm2.interval
    const previousEase = card.algorithm === 'fsrs'
      ? Math.max(1.3, (11 - card.fsrs.difficulty) / 2)
      : card.sm2.easeFactor

    const { result, sm2, fsrs } = scheduleCard(
      card.algorithm,
      card.sm2,
      card.fsrs,
      grade,
      settingsStore.settings
    )

    const updated: Card = {
      ...card,
      sm2,
      fsrs,
      status: result.status,
      dueDate: result.nextDue,
      lastReviewedAt: Date.now(),
      updatedAt: Date.now(),
    }

    await putToStore('cards', updated)
    const index = cards.value.findIndex(c => c.id === cardId)
    if (index !== -1) cards.value[index] = updated

    return {
      card: updated,
      previousInterval,
      newInterval: result.interval,
      previousEase,
      newEase: result.easeFactor,
    }
  }

  async function importCards(deckId: string, importData: ImportCardData[]): Promise<number> {
    const settingsStore = useSettingsStore()
    const deckStore = useDeckStore()
    const now = Date.now()
    const today = getTodayStart()

    const newCards: Card[] = importData.map(data => ({
      id: generateId(),
      deckId,
      front: data.front,
      back: data.back,
      templateId: deckStore.getDeck(deckId)?.templateId || 'default',
      tags: data.tags || [],
      status: 'new',
      algorithm: settingsStore.settings.algorithm,
      sm2: createDefaultSM2State(),
      fsrs: createDefaultFSRSState(),
      dueDate: today,
      createdAt: now,
      updatedAt: now,
      lastReviewedAt: null,
    }))

    await bulkAdd('cards', newCards)
    cards.value.push(...newCards)
    return newCards.length
  }

  async function migrateAlgorithm(newAlgorithm: 'sm2' | 'fsrs'): Promise<void> {
    const toUpdate: Card[] = cards.value.map(card => {
      if (card.algorithm === newAlgorithm) return card

      if (newAlgorithm === 'fsrs') {
        return {
          ...card,
          algorithm: 'fsrs',
          fsrs: migrateSM2toFSRS(card.sm2, card.status),
        }
      } else {
        return {
          ...card,
          algorithm: 'sm2',
          sm2: migrateFSRStoSM2(card.fsrs),
        }
      }
    })

    const db = await getDB()
    const tx = db.transaction('cards', 'readwrite')
    for (const card of toUpdate) {
      await tx.store.put(card)
    }
    await tx.done
    cards.value = toUpdate
  }

  function getDeckCardCounts(): Record<string, { total: number; due: number; new: number }> {
    const today = getTodayStart()
    const counts: Record<string, { total: number; due: number; new: number }> = {}

    for (const card of cards.value) {
      if (!counts[card.deckId]) {
        counts[card.deckId] = { total: 0, due: 0, new: 0 }
      }
      counts[card.deckId].total++
      if (card.status === 'new') counts[card.deckId].new++
      if (card.dueDate <= today) counts[card.deckId].due++
    }

    return counts
  }

  function getIntervals(): number[] {
    const today = getTodayStart()
    return cards.value.map(c => Math.max(0, Math.ceil((c.dueDate - today) / (24 * 60 * 60 * 1000))))
  }

  return {
    cards,
    loaded,
    todayDueCards,
    newCardsCount,
    learningCardsCount,
    reviewCardsCount,
    loadCards,
    getCardsByDeck,
    getCard,
    getDueCardsByDeck,
    createCard,
    updateCard,
    deleteCard,
    deleteCardsByDeck,
    reviewCard,
    importCards,
    migrateAlgorithm,
    getDeckCardCounts,
    getIntervals,
  }
})
