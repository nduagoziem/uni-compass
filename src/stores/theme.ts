import { defineStore } from 'pinia'

export type ThemeMode = 'light' | 'dark' | 'system'

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
}

export const useThemeStore = defineStore('theme', {
  state: () => ({
    mode: (localStorage.getItem('uc.theme') as ThemeMode | null) ?? 'system',
    systemDark: systemPrefersDark(),
  }),
  getters: {
    resolved: (state): 'light' | 'dark' => {
      if (state.mode === 'system') return state.systemDark ? 'dark' : 'light'
      return state.mode
    },
  },
  actions: {
    init(): void {
      const mq = window.matchMedia('(prefers-color-scheme: dark)')
      mq.addEventListener('change', (e) => {
        this.systemDark = e.matches
      })
      this.apply()
    },
    setMode(mode: ThemeMode): void {
      this.mode = mode
      localStorage.setItem('uc.theme', mode)
      this.apply()
    },
    cycle(): void {
      const order: ThemeMode[] = ['light', 'dark', 'system']
      const next = order[(order.indexOf(this.mode) + 1) % order.length]!
      this.setMode(next)
    },
    apply(): void {
      document.documentElement.dataset.theme = this.resolved
      const meta = document.querySelector('meta[name="theme-color"]')
      if (meta) meta.setAttribute('content', this.resolved === 'dark' ? '#0b0b0c' : '#f4f4f6')
    },
  },
})
