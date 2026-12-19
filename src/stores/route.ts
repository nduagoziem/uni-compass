import { defineStore } from 'pinia'
import type { LatLng, Place, Route } from '@/types'
import type { CampusModel } from '@/stores/model'
import { WalkRouter } from '@/lib/router'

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
      if (this.destination && p) this.recompute()
    },
    async routeTo(destination: Place, model: CampusModel): Promise<void> {
      this.destination = destination
      const origin = this.origin ?? model.meta.center
      this.planning = true
      this.error = null
      try {
        const router = new WalkRouter(model)
        this.route = router.route(origin, destination)
        if (!this.route) this.error = 'No walkable path found to this place.'
      } catch {
        this.error = 'Routing failed unexpectedly.'
      } finally {
        this.planning = false
      }
    },
    recompute(): void {
      if (!this.destination || !this.origin) return
      const router = new WalkRouter(useModelData())
      this.route = router.route(this.origin, this.destination)
    },
    clear(): void {
      this.route = null
      this.destination = null
      this.error = null
    },
  },
})

// late import guard to avoid a circular import at module init
let modelRef: CampusModel | null = null
export function bindModel(m: CampusModel): void {
  modelRef = m
}
function useModelData(): CampusModel {
  if (!modelRef) throw new Error('Campus model not bound')
  return modelRef
}
