import { describe, it, expect } from 'vitest'
import { SearchIndex } from '@/lib/search'
import { places as campusPlaces } from '@/data/campus'
import type { Place } from '@/types'

const idx = new SearchIndex(campusPlaces)

describe('SearchIndex', () => {
  it('finds by full name', () => {
    const hits = idx.search('Meridian Library')
    expect(hits[0]?.place.name).toBe('Meridian Library')
  })

  it('finds by alias', () => {
    const hits = idx.search('TLT')
    expect(hits.map((h) => h.place.name)).toContain('Twin Lecture Theatres')
  })

  it('finds by initials', () => {
    const hits = idx.search('lt1')
    expect(hits[0]?.place.name).toBe('Lecture Theatre 1')
  })

  it('resolves needs-based queries like "food"', () => {
    const hits = idx.search('food')
    expect(hits.length).toBeGreaterThan(0)
    const cats = new Set(hits.map((h) => h.place.category))
    expect(cats.has('dining')).toBe(true)
  })

  it('resolves "cash" to ATMs', () => {
    const hits = idx.search('cash')
    expect(hits[0]?.place.category).toBe('atm')
  })

  it('matches inside words (prefix)', () => {
    const hits = idx.search('libr')
    expect(hits[0]?.place.category).toBe('library')
  })

  it('is forgiving about case and spaces', () => {
    expect(idx.search('twin lecture')[0]?.place.name).toBe('Twin Lecture Theatres')
  })

  it('returns [] for empty/garbage queries without throwing', () => {
    expect(idx.search('')).toEqual([])
    expect(idx.search('   ')).toEqual([])
    expect(idx.search('xyzzyplugh')).toEqual([])
  })

  it('indexes user-added places too', () => {
    const mine: Place = {
      id: 'u-test',
      name: 'Hidden Study Nook',
      category: 'spot',
      position: { lat: 6.515, lng: 3.391 },
      aliases: ['the nook'],
    }
    const i2 = new SearchIndex([...campusPlaces, mine])
    expect(i2.search('nook')[0]?.place.id).toBe('u-test')
  })

  it('ranks exact matches above partial ones', () => {
    const hits = idx.search('The Hub')
    expect(hits[0]?.place.name).toBe('The Hub')
  })
})
