import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { ReviewLog, DailyStat, ReviewSession } from '@/types'
import { getAllFromStore, addToStore, putToStore, getFromStore } from '@/lib/db'
import { generateId, getDateString, getTodayStart, calculateStreak } from '@/lib/algorithm'

export const useStatsStore = defineStore('stats', () => {
  const reviewLogs = ref<ReviewLog[]>([])
  const dailyStats = ref<DailyStat[]>([])
  const sessions = ref<ReviewSession[]>([])
  const loaded = ref(false)

  async function loadAll() {
    reviewLogs.value = await getAllFromStore<ReviewLog>('reviewLogs')
    dailyStats.value = await getAllFromStore<DailyStat>('dailyStats')
    sessions.value = await getAllFromStore<ReviewSession>('sessions')
    loaded.value = true
  }

  const today = computed(() => getDateString(Date.now()))

  const todayStats = computed(() =>
    dailyStats.value.find(s => s.date === today.value) || {
      date: today.value,
      cardsReviewed: 0,
      correctCount: 0,
      newCards: 0,
      studyTime: 0,
    }
  )

  const streak = computed(() => {
    const dates = dailyStats.value
      .filter(s => s.cardsReviewed > 0)
      .map(s => s.date)
    return calculateStreak(dates)
  })

  const totalCardsReviewed = computed(() =>
    reviewLogs.value.length
  )

  const totalCorrect = computed(() =>
    reviewLogs.value.filter(l => l.grade >= 3).length
  )

  const accuracy = computed(() => {
    if (totalCardsReviewed.value === 0) return 0
    return Math.round((totalCorrect.value / totalCardsReviewed.value) * 100)
  })

  const last30DaysData = computed(() => {
    const result: (DailyStat & { timestamp: number })[] = []
    const now = getTodayStart()
    for (let i = 29; i >= 0; i--) {
      const date = new Date(now - i * 24 * 60 * 60 * 1000)
      const dateStr = date.toISOString().split('T')[0]
      const stat = dailyStats.value.find(s => s.date === dateStr)
      result.push({
        date: dateStr,
        cardsReviewed: stat?.cardsReviewed || 0,
        correctCount: stat?.correctCount || 0,
        newCards: stat?.newCards || 0,
        studyTime: stat?.studyTime || 0,
        timestamp: date.getTime(),
      })
    }
    return result
  })

  const heatmapData = computed(() => {
    const data: Record<string, number> = {}
    for (const stat of dailyStats.value) {
      data[stat.date] = stat.cardsReviewed
    }
    return data
  })

  async function addReviewLog(log: Omit<ReviewLog, 'id'>): Promise<ReviewLog> {
    const fullLog: ReviewLog = {
      ...log,
      id: generateId(),
    }
    await addToStore('reviewLogs', fullLog)
    reviewLogs.value.push(fullLog)
    await updateDailyStats(log)
    return fullLog
  }

  async function updateDailyStats(log: Omit<ReviewLog, 'id'>) {
    const date = getDateString(log.reviewedAt)
    const existing = dailyStats.value.find(s => s.date === date)
    const isNew = log.previousInterval === 0 && log.grade >= 3

    const stat: DailyStat = {
      date,
      cardsReviewed: (existing?.cardsReviewed || 0) + 1,
      correctCount: (existing?.correctCount || 0) + (log.grade >= 3 ? 1 : 0),
      newCards: (existing?.newCards || 0) + (isNew ? 1 : 0),
      studyTime: (existing?.studyTime || 0) + log.reviewDuration,
    }

    await putToStore('dailyStats', stat)
    const idx = dailyStats.value.findIndex(s => s.date === date)
    if (idx === -1) {
      dailyStats.value.push(stat)
    } else {
      dailyStats.value[idx] = stat
    }
  }

  async function startSession(deckId: string | null = null): Promise<ReviewSession> {
    const session: ReviewSession = {
      id: generateId(),
      deckId,
      startTime: Date.now(),
      endTime: null,
      cardsReviewed: 0,
      correctCount: 0,
      incorrectCount: 0,
    }
    await addToStore('sessions', session)
    sessions.value.push(session)
    return session
  }

  async function updateSession(
    sessionId: string,
    updates: Partial<Pick<ReviewSession, 'cardsReviewed' | 'correctCount' | 'incorrectCount'>>
  ): Promise<ReviewSession | null> {
    const session = sessions.value.find(s => s.id === sessionId)
    if (!session) return null

    const updated: ReviewSession = {
      ...session,
      cardsReviewed: (session.cardsReviewed || 0) + (updates.cardsReviewed || 0),
      correctCount: (session.correctCount || 0) + (updates.correctCount || 0),
      incorrectCount: (session.incorrectCount || 0) + (updates.incorrectCount || 0),
    }
    await putToStore('sessions', updated)
    const idx = sessions.value.findIndex(s => s.id === sessionId)
    if (idx !== -1) sessions.value[idx] = updated
    return updated
  }

  async function endSession(sessionId: string): Promise<ReviewSession | null> {
    const session = sessions.value.find(s => s.id === sessionId)
    if (!session) return null

    const updated: ReviewSession = {
      ...session,
      endTime: Date.now(),
    }
    await putToStore('sessions', updated)
    const idx = sessions.value.findIndex(s => s.id === sessionId)
    if (idx !== -1) sessions.value[idx] = updated
    return updated
  }

  function getLogsByDeck(deckId: string): ReviewLog[] {
    return reviewLogs.value.filter(l => l.deckId === deckId)
  }

  function getLogsByCard(cardId: string): ReviewLog[] {
    return reviewLogs.value
      .filter(l => l.cardId === cardId)
      .sort((a, b) => b.reviewedAt - a.reviewedAt)
  }

  function exportDeckData(deckId: string): string {
    const data = {
      reviewLogs: getLogsByDeck(deckId),
      dailyStats: dailyStats.value,
      exportedAt: new Date().toISOString(),
    }
    return JSON.stringify(data, null, 2)
  }

  function exportAllData(): string {
    const data = {
      reviewLogs: reviewLogs.value,
      dailyStats: dailyStats.value,
      sessions: sessions.value,
      exportedAt: new Date().toISOString(),
    }
    return JSON.stringify(data, null, 2)
  }

  return {
    reviewLogs,
    dailyStats,
    sessions,
    loaded,
    todayStats,
    streak,
    totalCardsReviewed,
    totalCorrect,
    accuracy,
    last30DaysData,
    heatmapData,
    loadAll,
    addReviewLog,
    startSession,
    updateSession,
    endSession,
    getLogsByDeck,
    getLogsByCard,
    exportDeckData,
    exportAllData,
  }
})
