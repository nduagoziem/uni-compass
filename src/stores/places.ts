import { defineStore } from 'pinia'
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Place } from '@/types'

/**
 * Offline place queue in IndexedDB (via `idb`). Crowdsourced places a student
 * adds on this device live here; the base dataset ships in the bundle. This is
 * deliberately local-only: the app is no-login and makes zero network requests,
 * so there is no server to sync to. Export/import is file-based instead.
 */

interface UcDB extends DBSchema {
  places: {
    key: string
    value: Place
  }
}

let dbPromise: Promise<IDBPDatabase<UcDB>> | null = null

function db(): Promise<IDBPDatabase<UcDB>> {
  if (!dbPromise) {
    dbPromise = openDB<UcDB>('uni-compass', 1, {
      upgrade(d) {
        if (!d.objectStoreNames.contains('places')) {
          d.createObjectStore('places', { keyPath: 'id' })
        }
      },
    })
  }
  return dbPromise
}

export const usePlacesStore = defineStore('places', {
  state: () => ({
    userPlaces: [] as Place[],
    loaded: false,
  }),
  actions: {
    async load(): Promise<void> {
      try {
        const d = await db()
        this.userPlaces = await d.getAll('places')
      } catch {
        this.userPlaces = []
      }
      this.loaded = true
    },
    async addPlace(place: Place): Promise<void> {
      this.userPlaces.push(place)
      try {
        const d = await db()
        await d.put('places', place)
      } catch {
        // storage unavailable (private mode): keep in memory for this session
      }
    },
    async removePlace(id: string): Promise<void> {
      this.userPlaces = this.userPlaces.filter((p) => p.id !== id)
      try {
        const d = await db()
        await d.delete('places', id)
      } catch {
        // ignore
      }
    },
    async exportAll(): Promise<Place[]> {
      return [...this.userPlaces]
    },
    async importPlaces(places: Place[]): Promise<number> {
      let added = 0
      for (const p of places) {
        if (this.userPlaces.some((x) => x.id === p.id)) continue
        await this.addPlace(p)
        added++
      }
      return added
    },
  },
})
