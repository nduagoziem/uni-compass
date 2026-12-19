import { defineStore } from 'pinia'
import type { CampusData, LatLng, Place, Route } from '@/types'
import { campusData, campusMeta } from '@/data/campus'
import { WalkRouter } from '@/lib/router'
import { usePlacesStore } from '@/stores/places'

/** The full map model: base GeoJSON + crowdsourced places, built on demand. */
export interface CampusModel extends CampusData {
  meta: typeof campusMeta
}

export function buildCampusModel(userPlaces: Place[]): CampusModel {
  return {
    meta: campusMeta,
    buildings: campusData.buildings,
    areas: campusData.areas,
    walkways: campusData.walkways,
    places: [...campusData.places, ...userPlaces],
  }
}

function currentModel(): CampusModel {
  const placesStore = usePlacesStore()
  return buildCampusModel(placesStore.userPlaces)
}

export const useRouteStore = defineStore('route', {
  state: () => ({
    route: null as Route | null,
    destination: null as Place | null,
    origin: null as LatLng | null, // live device position when tracking
    planning: false,
    error: null as string | null,
  }),
  actions: {
    setOrigin(p: LatLng | null): void {
      this.origin = p
      if (this.destination) this.routeToCurrent()
    },
    routeTo(destination: Place): void {
      this.destination = destination
      this.routeToCurrent()
    },
    routeToCurrent(): void {
      const destination = this.destination
      if (!destination) return
      const origin = this.origin ?? campusMeta.center
      this.planning = true
      this.error = null
      try {
        const router = new WalkRouter(currentModel())
        this.route = router.route(origin, destination)
        if (!this.route) this.error = 'No walkable path found to this place.'
      } catch {
        this.error = 'Routing failed unexpectedly.'
      } finally {
        this.planning = false
      }
    },
    clear(): void {
      this.route = null
      this.destination = null
      this.error = null
    },
  },
})
