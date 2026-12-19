import { defineStore } from 'pinia'
import type { Place } from '@/types'

export type SheetView = 'none' | 'search' | 'place' | 'settings' | 'add'

export const useUiStore = defineStore('ui', {
  state: () => ({
    view: 'none' as SheetView,
    /** Place shown in the place sheet. */
    selected: null as Place | null,
    /** Map position captured for the add-place flow. */
    pendingPosition: null as { lat: number; lng: number } | null,
    compassOpen: false,
    toast: null as string | null,
  }),
  actions: {
    openSearch(): void {
      this.view = 'search'
    },
    openPlace(p: Place): void {
      this.selected = p
      this.view = 'place'
    },
    openSettings(): void {
      this.view = 'settings'
    },
    openAddAt(position: { lat: number; lng: number }): void {
      this.pendingPosition = position
      this.view = 'add'
    },
    closeSheet(): void {
      this.view = 'none'
      this.selected = null
    },
    closeAll(): void {
      this.view = 'none'
      this.selected = null
      this.pendingPosition = null
      this.compassOpen = false
    },
    showToast(msg: string): void {
      this.toast = msg
      window.setTimeout(() => {
        if (this.toast === msg) this.toast = null
      }, 2600)
    },
  },
})
