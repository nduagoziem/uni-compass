import { defineStore } from 'pinia'
import type { Place } from '@/types'

export type SheetView = 'none' | 'search' | 'place' | 'settings' | 'add'

export const useUiStore = defineStore('ui', {
  state: () => ({
    view: 'none' as SheetView,
    /** Place shown in the place sheet. */
    selected: null as Place | null,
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
    openAdd(): void {
      this.view = 'add'
    },
    closeSheet(): void {
      this.view = 'none'
      if (this.view !== 'place') this.selected = null
    },
    closeAll(): void {
      this.view = 'none'
      this.selected = null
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
