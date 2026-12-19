import { computed } from 'vue'
import { campusData } from '@/data/campus'
import { SearchIndex } from '@/lib/search'
import { usePlacesStore } from '@/stores/places'

/**
 * The search index spans base data plus user-contributed places. Rebuilt
 * (cheaply — hundreds of entries) whenever the places store changes.
 */

export function createSearchIndex(userPlaces: ReturnType<typeof usePlacesStore>['userPlaces']): SearchIndex {
  return new SearchIndex([...campusData.places, ...userPlaces])
}

export function useSearch() {
  const placesStore = usePlacesStore()
  const index = computed(() => createSearchIndex(placesStore.userPlaces))
  return {
    query(q: string, limit = 8) {
      return index.value.search(q, limit)
    },
  }
}
