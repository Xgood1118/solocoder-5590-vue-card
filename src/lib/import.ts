import Papa from 'papaparse'
import JSZip from 'jszip'
import initSqlJs from 'sql.js'
import type { Database } from 'sql.js'
import type { ImportCardData } from '@/types'

export function parseTSV(content: string): ImportCardData[] {
  const lines = content.trim().split('\n')
  const cards: ImportCardData[] = []

  for (const line of lines) {
    const trimmedLine = line.trim()
    if (!trimmedLine) continue

    const parts = trimmedLine.split('\t')
    if (parts.length >= 2) {
      const [front, back, ...rest] = parts
      const trimmedFront = front.trim()
      const trimmedBack = back.trim()
      if (!trimmedFront || !trimmedBack) continue
      const tags = rest.length > 0 ? rest.join('\t').split(',').map(t => t.trim()).filter(Boolean) : []
      cards.push({
        front: trimmedFront,
        back: trimmedBack,
        tags,
      })
    }
  }

  return cards
}

export function parseCSV(content: string): ImportCardData[] {
  const result = (Papa as any).parse(content, {
    header: true,
    skipEmptyLines: true,
    trimHeaders: true,
  }) as { errors: any[]; data: Record<string, string>[] }

  const cards: ImportCardData[] = []

  if (result.errors.length > 0) {
    console.warn('CSV parsing warnings:', result.errors)
  }

  for (const row of result.data) {
    const front = row['front'] || row['Front'] || row['正面'] || row['question'] || row['Question'] || ''
    const back = row['back'] || row['Back'] || row['反面'] || row['answer'] || row['Answer'] || ''
    const tagsStr = row['tags'] || row['Tags'] || row['标签'] || ''
    const tags = tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(Boolean) : []

    if (front && back) {
      cards.push({ front, back, tags })
    }
  }

  return cards
}

async function extractCardsFromApkg(buffer: ArrayBuffer): Promise<ImportCardData[]> {
  const SQL = await initSqlJs()
  const zip = await JSZip.loadAsync(buffer)
  const cards: ImportCardData[] = []

  const dbFile = zip.file('collection.anki2') || zip.file('collection.anki21')
  if (!dbFile) {
    throw new Error('Invalid APKG file: missing database')
  }

  const dbData = await dbFile.async('uint8array')
  const db = new SQL.Database(dbData) as Database

  try {
    const notesResult = db.exec(`
      SELECT flds, tags FROM notes
    `)

    if (notesResult.length > 0 && notesResult[0].values) {
      for (const row of notesResult[0].values) {
        const flds = row[0] as string
        const tags = (row[1] as string).split(' ').filter(Boolean)
        const fields = flds.split('\x1f')

        if (fields.length >= 2) {
          const front = fields[0].trim()
          const back = fields.slice(1).join('\n\n').trim()
          if (!front || !back) continue
          cards.push({
            front,
            back,
            tags,
          })
        } else if (fields.length === 1) {
          const text = fields[0].trim()
          if (!text) continue
          const midpoint = Math.floor(text.length / 2)
          const front = text.slice(0, midpoint).trim()
          const back = text.slice(midpoint).trim()
          if (!front || !back) continue
          cards.push({
            front,
            back,
            tags,
          })
        }
      }
    }
  } finally {
    db.close()
  }

  return cards
}

export async function parseAPKG(file: File): Promise<ImportCardData[]> {
  const buffer = await file.arrayBuffer()
  return extractCardsFromApkg(buffer)
}

export function detectFormat(filename: string): 'tsv' | 'csv' | 'apkg' {
  const ext = filename.toLowerCase().split('.').pop()
  if (ext === 'apkg') return 'apkg'
  if (ext === 'csv') return 'csv'
  return 'tsv'
}

export async function parseImportFile(file: File): Promise<ImportCardData[]> {
  const format = detectFormat(file.name)

  if (format === 'apkg') {
    return parseAPKG(file)
  }

  const content = await file.text()

  if (format === 'csv') {
    return parseCSV(content)
  }

  return parseTSV(content)
}
