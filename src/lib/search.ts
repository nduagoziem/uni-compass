import type { Place, PlaceCategory, SearchHit } from '@/types'
import { CATEGORY_LABELS } from '@/types'

/**
 * Hand-written search index. No dependencies.
 *
 * Strategy:
 *  - token trigram-ish prefix matching over name + aliases, weighted,
 *  - exact / prefix / initials bonuses (e.g. "tlt", "lt1", "mama t"),
 *  - category keyword table so "food", "cash", "doctor" resolve,
 *  - stable tie-break by name length then id.
 */

interface IndexedEntry {
  place: Place
  /** lowercase searchable tokens: name tokens + alias tokens */
  tokens: string[]
  nameLower: string
  aliasLowers: string[]
  noteLower: string
  initials: string
}

/** Keywords a fresher would type that map to categories. */
const CATEGORY_KEYWORDS: ReadonlyArray<readonly [string[], PlaceCategory]> = [
  [['food', 'eat', 'eating', 'hunger', 'jollof', 'lunch', 'dinner', 'breakfast', 'canteen', 'cafe', 'café'], 'dining'],
  [['cash', 'atm', 'money', 'withdraw'], 'atm'],
  [['doctor', 'sick', 'ill', 'hospital', 'health', 'medicine', 'sickbay', 'sick bay'], 'clinic'],
  [['sleep', 'hostel', 'dorm', 'room', 'accommodation'], 'hostel'],
  [['read', 'reading', 'study', 'studying', 'book', 'books'], 'library'],
  [['toilet', 'urinal', 'restroom', 'wc', 'loo', 'bathroom'], 'toilet'],
  [['water', 'thirsty', 'drink'], 'water'],
  [['class', 'lecture', 'hall', 'theatre', 'theater'], 'lecture-hall'],
  [['lab', 'laboratory'], 'laboratory'],
  [['bus', 'shuttle', 'taxi', 'park', 'transport'], 'transport'],
  [['football', 'sport', 'sports', 'gym', 'field', 'pitch', 'jog'], 'sports'],
  [['pray', 'prayer', 'church', 'chapel', 'mosque', 'worship'], 'worship'],
  [['shop', 'buy', 'provision', 'supermarket'], 'shop'],
  [['department', 'faculty', 'dept'], 'faculty'],
]

function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .split(/[^a-z0-9'’]+/)
    .filter((t) => t.length > 0)
}

function initialsOf(s: string): string {
  return tokenize(s)
    .map((t) => t[0]!)
    .join('')
}

export class SearchIndex {
  private entries: IndexedEntry[] = []
  private byId = new Map<string, IndexedEntry>()

  constructor(places: Place[]) {
    for (const place of places) {
      const aliasLowers = (place.aliases ?? []).map((a) => a.toLowerCase())
      const tokens = [
        ...tokenize(place.name),
        ...aliasLowers.flatMap((a) => tokenize(a)),
        tokenize(CATEGORY_LABELS[place.category])[0] ?? '',
      ].filter(Boolean)
      const entry: IndexedEntry = {
        place,
        tokens: [...new Set(tokens)],
        nameLower: place.name.toLowerCase(),
        aliasLowers,
        noteLower: (place.note ?? '').toLowerCase(),
        initials: initialsOf(place.name),
      }
      this.entries.push(entry)
      this.byId.set(place.id, entry)
    }
  }

  get size(): number {
    return this.entries.length
  }

  byIdOrNull(id: string): Place | null {
    return this.byId.get(id)?.place ?? null
  }

  /** Query the index. Returns ranked hits, best first, up to `limit`. */
  search(rawQuery: string, limit = 8): SearchHit[] {
    const q = rawQuery.trim().toLowerCase()
    if (q.length === 0) return []
    const qTokens = tokenize(q)
    if (qTokens.length === 0) return []

    const hits: SearchHit[] = []
    for (const entry of this.entries) {
      const score = this.scoreEntry(entry, q, qTokens)
      if (score > 0) hits.push({ place: entry.place, score, matched: this.matchedField(entry, qTokens) })
    }
    hits.sort((a, b) => b.score - a.score || a.place.name.length - b.place.name.length || a.place.id.localeCompare(b.place.id))
    return hits.slice(0, limit)
  }

  private matchedField(entry: IndexedEntry, qTokens: string[]): SearchHit['matched'] {
    if (entry.noteLower && qTokens.some((qt) => entry.noteLower.includes(qt))) return 'note'
    if (entry.aliasLowers.some((a) => qTokens.some((qt) => a.includes(qt)))) return 'alias'
    return 'name'
  }

  private scoreEntry(entry: IndexedEntry, q: string, qTokens: string[]): number {
    let best = 0

    // whole-query against name
    best = Math.max(best, this.textScore(entry.nameLower, q, 0))
    for (const alias of entry.aliasLowers) best = Math.max(best, this.textScore(alias, q, -1))
    best = Math.max(best, this.textScore(entry.initials, q, 4))

    // per-token scoring, summed with diminishing weight
    let tokenScore = 0
    let weight = 1
    for (const qt of qTokens) {
      let t = 0
      t = Math.max(t, this.textScore(entry.nameLower, qt, 0))
      for (const alias of entry.aliasLowers) t = Math.max(t, this.textScore(alias, qt, -1))
      t = Math.max(t, this.textScore(entry.initials, qt, 4))
      if (t === 0) {
        // category keyword fallback
        for (const [words, cat] of CATEGORY_KEYWORDS) {
          if (words.includes(qt) && entry.place.category === cat) {
            t = Math.max(t, 8)
            break
          }
        }
        // note body, weakest signal
        if (t === 0 && entry.noteLower.includes(qt)) t = 3
      }
      tokenScore += t * weight
      weight *= 0.6
    }
    best = Math.max(best, tokenScore)
    return best
  }

  /** Score one lowercase haystack against one lowercase needle. */
  private textScore(haystack: string, needle: string, weightBias: number): number {
    if (needle.length === 0) return 0
    if (haystack === needle) return 100
    const idx = haystack.indexOf(needle)
    if (idx === -1) return 0
    const wordStart = idx === 0 || /[^a-z0-9]/.test(haystack[idx - 1]!)
    let score = wordStart ? 60 : 30
    score += Math.max(0, 20 - idx) // earlier is better
    score += Math.min(needle.length, 10) * 2 // longer matches are more confident
    score += weightBias
    return score
  }
}


