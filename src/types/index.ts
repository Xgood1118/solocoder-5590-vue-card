export type AlgorithmType = 'sm2' | 'fsrs'

export type Grade = 0 | 1 | 2 | 3 | 4 | 5

export type ReviewGrade = 1 | 2 | 3 | 4

export type CardStatus = 'new' | 'learning' | 'review' | 'relearning'

export type SortOrder = 'due' | 'random' | 'difficulty'

export interface Deck {
  id: string
  name: string
  description: string
  coverImage?: string
  templateId: string
  createdAt: number
  updatedAt: number
  cardCount?: number
}

export interface Template {
  id: string
  name: string
  frontTemplate: string
  backTemplate: string
  isDefault: boolean
  createdAt: number
  updatedAt: number
}

export interface SM2State {
  easeFactor: number
  interval: number
  repetitions: number
}

export interface FSRSState {
  stability: number
  difficulty: number
  reps: number
  lapses: number
  state: CardStatus
  lastReview: number | null
}

export interface Card {
  id: string
  deckId: string
  front: string
  back: string
  cloze?: string
  coverImage?: string
  templateId: string
  tags: string[]
  status: CardStatus
  algorithm: AlgorithmType
  sm2: SM2State
  fsrs: FSRSState
  dueDate: number
  createdAt: number
  updatedAt: number
  lastReviewedAt: number | null
}

export interface ReviewLog {
  id: string
  cardId: string
  deckId: string
  grade: Grade
  previousInterval: number
  newInterval: number
  previousEase: number
  newEase: number
  reviewedAt: number
  reviewDuration: number
  algorithm: AlgorithmType
}

export interface ReviewSession {
  id: string
  deckId: string | null
  startTime: number
  endTime: number | null
  cardsReviewed: number
  correctCount: number
  incorrectCount: number
}

export interface DailyStat {
  date: string
  cardsReviewed: number
  correctCount: number
  newCards: number
  studyTime: number
}

export interface Settings {
  algorithm: AlgorithmType
  dailyNewCardLimit: number
  sortOrder: SortOrder
  leechThreshold: number
  maximumInterval: number
  fsrsWeights: number[]
  fsrsRequestRetention: number
  showAnswerTimer: boolean
  autoFlipDelay: number
  theme: 'light' | 'dark' | 'system'
  soundEnabled: boolean
}

export interface FSRSParams {
  requestRetention: number
  maximumInterval: number
  weights: number[]
}

export interface SchedulingResult {
  interval: number
  easeFactor: number
  repetitions: number
  nextDue: number
  status: CardStatus
}

export interface ImportCardData {
  front: string
  back: string
  tags?: string[]
}

export interface ForecastDay {
  date: string
  count: number
}
