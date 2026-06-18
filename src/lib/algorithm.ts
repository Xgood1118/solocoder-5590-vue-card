import type { Grade, SM2State, FSRSState, SchedulingResult, Settings, CardStatus } from '@/types'

const DAY_MS = 24 * 60 * 60 * 1000

export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9)
}

export function createDefaultSM2State(): SM2State {
  return {
    easeFactor: 2.5,
    interval: 0,
    repetitions: 0,
  }
}

export function createDefaultFSRSState(): FSRSState {
  return {
    stability: 0,
    difficulty: 5,
    reps: 0,
    lapses: 0,
    state: 'new',
    lastReview: null,
  }
}

export function getTodayStart(): number {
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return now.getTime()
}

export function getDateString(timestamp: number): string {
  const date = new Date(timestamp)
  return date.toISOString().split('T')[0]
}

export function addDays(timestamp: number, days: number): number {
  return timestamp + days * DAY_MS
}

export function scheduleSM2(state: SM2State, grade: Grade): SchedulingResult {
  let { easeFactor, interval, repetitions } = state
  let newStatus: CardStatus

  if (grade < 3) {
    repetitions = 0
    interval = 0
    easeFactor = Math.max(1.3, easeFactor - 0.2)
    newStatus = 'relearning'
  } else {
    if (repetitions === 0) {
      interval = 1
    } else if (repetitions === 1) {
      interval = 6
    } else {
      interval = Math.round(interval * easeFactor)
    }
    repetitions += 1

    if (grade === 3) {
      easeFactor = easeFactor
    } else if (grade === 4) {
      easeFactor = easeFactor + 0.1
    } else if (grade === 5) {
      easeFactor = easeFactor + 0.15
    }
    newStatus = repetitions > 1 ? 'review' : 'learning'
  }

  return {
    interval,
    easeFactor,
    repetitions,
    nextDue: addDays(getTodayStart(), interval),
    status: newStatus,
  }
}

const DEFAULT_FSRS_WEIGHTS = [
  0.4, 0.9, 0.0, 2.1, 0.04, 1.4, 0.0,
  0.8, 2.0, 0.6, 0.8, 0.0, 0.0, 0.5,
  0.0, 0.0, 0.2, 1.2, 0.0, 0.0, 1.0,
]

function calculateRetention(stability: number): number {
  return Math.exp(Math.log(0.9) * (1 / Math.max(stability, 0.001)))
}

function nextInterval(stability: number, requestRetention: number, maximumInterval: number): number {
  const interval = stability * Math.log(requestRetention) / Math.log(0.9)
  return Math.min(Math.max(1, Math.round(interval)), maximumInterval)
}

function initStability(grade: Grade, w: number[]): number {
  if (grade < 2) return 0.1
  return Math.max(0.1, w[0] * Math.pow(grade / 5 + 0.5, -w[1]))
}

function initDifficulty(grade: Grade, w: number[]): number {
  return Math.min(10, Math.max(1, w[2] - w[3] * Math.log(grade)))
}

export function scheduleFSRS(
  state: FSRSState,
  grade: Grade,
  settings: Settings
): SchedulingResult {
  const w = settings.fsrsWeights.length > 0 ? settings.fsrsWeights : DEFAULT_FSRS_WEIGHTS
  const requestRetention = settings.fsrsRequestRetention
  const { maximumInterval } = settings
  const now = Date.now()
  const elapsedDays = state.lastReview ? (now - state.lastReview) / DAY_MS : 0

  let { stability, difficulty, reps, lapses } = state
  let newStatus: CardStatus = state.state

  if (grade < 2) {
    lapses += 1
    newStatus = 'relearning'
    stability = Math.max(
      w[16],
      w[17] * Math.pow(difficulty, -w[18]) * (Math.pow(stability + 1, w[19]) - 1)
    )
    difficulty = Math.min(10, Math.max(1, w[4] + (difficulty - w[4]) * w[5]))
    reps = Math.max(reps, 1)
  } else {
    reps += 1
    if (state.state === 'new') {
      stability = initStability(grade, w)
      difficulty = initDifficulty(grade, w)
      newStatus = 'learning'
    } else {
      if (elapsedDays > 0) {
        const retrievability = Math.exp(Math.log(0.9) * (elapsedDays / Math.max(stability, 0.0001)))
        difficulty = Math.min(
          10,
          Math.max(1, difficulty + w[6] * (grade - 3))
        )
        if (grade >= 2) {
          const hardPenalty = grade === 2 ? w[15] : 1
          const easyBonus = grade === 4 ? w[14] : 1
          stability = Math.max(
            0.1,
            stability * (1 + Math.exp(w[8]) * (11 - difficulty) * Math.pow(stability, -w[9]) * (Math.exp((1 - retrievability) * w[10]) - 1) * hardPenalty * easyBonus)
          )
          newStatus = 'review'
        }
      }
    }
  }

  const interval = nextInterval(stability, requestRetention, maximumInterval)

  return {
    interval,
    easeFactor: 2.5,
    repetitions: reps,
    nextDue: addDays(getTodayStart(), interval),
    status: newStatus,
  }
}

export function scheduleCard(
  algorithm: 'sm2' | 'fsrs',
  sm2State: SM2State,
  fsrsState: FSRSState,
  grade: Grade,
  settings: Settings
): {
  result: SchedulingResult
  sm2: SM2State
  fsrs: FSRSState
} {
  if (algorithm === 'sm2') {
    const result = scheduleSM2(sm2State, grade)
    return {
      result,
      sm2: {
        easeFactor: result.easeFactor,
        interval: result.interval,
        repetitions: result.repetitions,
      },
      fsrs: {
        ...fsrsState,
        lastReview: Date.now(),
        state: result.status,
        reps: result.repetitions,
      },
    }
  } else {
    const result = scheduleFSRS(fsrsState, grade, settings)
    return {
      result,
      sm2: {
        easeFactor: sm2State.easeFactor,
        interval: result.interval,
        repetitions: result.repetitions,
      },
      fsrs: {
        stability: fsrsState.stability,
        difficulty: fsrsState.difficulty,
        reps: result.repetitions,
        lapses: fsrsState.lapses,
        state: result.status,
        lastReview: Date.now(),
      },
    }
  }
}

export function migrateSM2toFSRS(sm2: SM2State, status: CardStatus): FSRSState {
  const stability = Math.max(1, sm2.interval)
  const difficulty = Math.max(1, Math.min(10, 11 - sm2.easeFactor * 2))
  return {
    stability,
    difficulty,
    reps: sm2.repetitions,
    lapses: 0,
    state: status,
    lastReview: null,
  }
}

export function migrateFSRStoSM2(fsrs: FSRSState): SM2State {
  return {
    easeFactor: Math.max(1.3, Math.min(3, (11 - fsrs.difficulty) / 2)),
    interval: Math.max(0, Math.round(fsrs.stability)),
    repetitions: fsrs.reps,
  }
}

export function forecastDueCards(
  intervals: number[],
  days: number = 30
): { date: string; count: number }[] {
  const today = getTodayStart()
  const forecast: { date: string; count: number }[] = []

  for (let i = 0; i < days; i++) {
    const date = addDays(today, i)
    const dateStr = getDateString(date)
    forecast.push({ date: dateStr, count: 0 })
  }

  for (const interval of intervals) {
    if (interval >= 0 && interval < days) {
      forecast[interval].count++
    }
  }

  return forecast
}

export function calculateStreak(dates: string[]): number {
  if (dates.length === 0) return 0

  const sortedDates = [...dates].sort().reverse()
  const today = getDateString(Date.now())
  const yesterday = getDateString(Date.now() - DAY_MS)

  if (sortedDates[0] !== today && sortedDates[0] !== yesterday) {
    return 0
  }

  let streak = 1
  for (let i = 1; i < sortedDates.length; i++) {
    const current = new Date(sortedDates[i - 1])
    const prev = new Date(sortedDates[i])
    const diffDays = Math.round((current.getTime() - prev.getTime()) / DAY_MS)

    if (diffDays === 1) {
      streak++
    } else {
      break
    }
  }

  return streak
}
