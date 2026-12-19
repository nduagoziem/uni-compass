import { campusData } from '@/data/campus'
import { SearchIndex } from '@/lib/search'
import type { Place } from '@/types'
import { usePlacesStore } from '@/stores/places'

/**
 * Boot-time singletons. The search index is rebuilt whenever the user contributes
 * a place; it is cheap (hundreds of entries) so we simply recreate it.
 */

export function buildSearchIndex(userPlaces: Place[]): SearchIndex {
  return new SearchIndex([...campusData.places, ...userPlaces])
}

export const searchIndex = {
  current: new SearchIndex(campusData.places),
  rebuild(userPlaces: Place[]): void {
    this.current = buildSearchIndex(userPlaces)
  },
  query(q: string, limit?: number) {
    return this.current.search(q, limit)
  },
}

// keep the index fresh when the places store changes
const placesStore = usePlacesStore()
void placesStore.$subscribe(() => {
  searchIndex.rebuild(placesStore.userPlaces)
})
