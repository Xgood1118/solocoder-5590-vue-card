import { openDB } from 'idb'
import type { IDBPDatabase, DBSchema } from 'idb'
import type { Deck, Card, Template, ReviewLog, ReviewSession, DailyStat, Settings } from '@/types'

type StoreName = 'decks' | 'cards' | 'templates' | 'reviewLogs' | 'sessions' | 'dailyStats' | 'settings'

interface AppDBSchema extends DBSchema {
  decks: {
    key: string
    value: Deck
    indexes: { 'by-createdAt': number }
  }
  cards: {
    key: string
    value: Card
    indexes: {
      'by-deckId': string
      'by-dueDate': number
      'by-status': string
      'by-deckId-status': [string, string]
    }
  }
  templates: {
    key: string
    value: Template
  }
  reviewLogs: {
    key: string
    value: ReviewLog
    indexes: {
      'by-cardId': string
      'by-deckId': string
      'by-reviewedAt': number
    }
  }
  sessions: {
    key: string
    value: ReviewSession
    indexes: { 'by-startTime': number }
  }
  dailyStats: {
    key: string
    value: DailyStat
  }
  settings: {
    key: string
    value: Settings
  }
}

const DB_NAME = 'spaced-repetition-db'
const DB_VERSION = 1

let dbPromise: Promise<IDBPDatabase<AppDBSchema>> | null = null

export function initDB(): Promise<IDBPDatabase<AppDBSchema>> {
  if (dbPromise) return dbPromise

  dbPromise = openDB<AppDBSchema>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('decks')) {
        const deckStore = db.createObjectStore('decks', { keyPath: 'id' })
        deckStore.createIndex('by-createdAt', 'createdAt')
      }

      if (!db.objectStoreNames.contains('cards')) {
        const cardStore = db.createObjectStore('cards', { keyPath: 'id' })
        cardStore.createIndex('by-deckId', 'deckId')
        cardStore.createIndex('by-dueDate', 'dueDate')
        cardStore.createIndex('by-status', 'status')
        cardStore.createIndex('by-deckId-status', ['deckId', 'status'])
      }

      if (!db.objectStoreNames.contains('templates')) {
        db.createObjectStore('templates', { keyPath: 'id' })
      }

      if (!db.objectStoreNames.contains('reviewLogs')) {
        const logStore = db.createObjectStore('reviewLogs', { keyPath: 'id' })
        logStore.createIndex('by-cardId', 'cardId')
        logStore.createIndex('by-deckId', 'deckId')
        logStore.createIndex('by-reviewedAt', 'reviewedAt')
      }

      if (!db.objectStoreNames.contains('sessions')) {
        const sessionStore = db.createObjectStore('sessions', { keyPath: 'id' })
        sessionStore.createIndex('by-startTime', 'startTime')
      }

      if (!db.objectStoreNames.contains('dailyStats')) {
        db.createObjectStore('dailyStats', { keyPath: 'date' })
      }

      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'id' })
      }
    },
  })

  return dbPromise
}

export async function getDB(): Promise<IDBPDatabase<AppDBSchema>> {
  return initDB()
}

export async function getAllFromStore<T>(storeName: StoreName): Promise<T[]> {
  const db = await getDB()
  return db.getAll(storeName) as Promise<T[]>
}

export async function getFromStore<T>(storeName: StoreName, key: string): Promise<T | undefined> {
  const db = await getDB()
  return db.get(storeName, key) as Promise<T | undefined>
}

export async function addToStore<T extends { id?: string }>(storeName: StoreName, value: T): Promise<string> {
  const db = await getDB()
  return db.add(storeName, value as any) as Promise<string>
}

export async function putToStore<T extends { id?: string; date?: string }>(storeName: StoreName, value: T): Promise<string> {
  const db = await getDB()
  return db.put(storeName, value as any) as Promise<string>
}

export async function deleteFromStore(storeName: StoreName, key: string): Promise<void> {
  const db = await getDB()
  return db.delete(storeName, key)
}

export async function clearStore(storeName: StoreName): Promise<void> {
  const db = await getDB()
  return db.clear(storeName)
}

export async function bulkAdd<T extends { id?: string }>(storeName: StoreName, values: T[]): Promise<void> {
  const db = await getDB()
  const tx = db.transaction(storeName, 'readwrite')
  const store = tx.store
  await Promise.all(values.map(v => store.add(v as any)))
  await tx.done
}

export async function bulkPut<T extends { id?: string; date?: string }>(storeName: StoreName, values: T[]): Promise<void> {
  const db = await getDB()
  const tx = db.transaction(storeName, 'readwrite')
  const store = tx.store
  await Promise.all(values.map(v => store.put(v as any)))
  await tx.done
}
