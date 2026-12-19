<script setup lang="ts">
import { ref } from 'vue'
import SheetShell from '@/components/SheetShell.vue'
import { useUiStore } from '@/stores/ui'
import { useThemeStore, type ThemeMode } from '@/stores/theme'
import { usePlacesStore } from '@/stores/places'
import { CATEGORY_LABELS, type Place } from '@/types'

const ui = useUiStore()
const theme = useThemeStore()
const placesStore = usePlacesStore()

const modes: { value: ThemeMode; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

const fileEl = ref<HTMLInputElement | null>(null)

async function onExport(): Promise<void> {
  const places = await placesStore.exportAll()
  const blob = new Blob([JSON.stringify({ type: 'uni-compass-places', version: 1, places }, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'uni-compass-places.json'
  a.click()
  URL.revokeObjectURL(url)
}

async function onImportFile(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const text = await file.text()
    const parsed = JSON.parse(text) as { places?: Place[] }
    if (!Array.isArray(parsed.places)) throw new Error('bad shape')
    const added = await placesStore.importPlaces(parsed.places)
    ui.showToast(`Imported ${added} place${added === 1 ? '' : 's'}.`)
  } catch {
    ui.showToast('That file did not look like a uni-compass export.')
  } finally {
    input.value = ''
  }
}
</script>

<template>
  <SheetShell @close="ui.closeSheet()">
    <h2>Settings</h2>

    <section class="section">
      <p class="tiny-label">appearance</p>
      <div class="modes">
        <button
          v-for="m in modes"
          :key="m.value"
          class="chip"
          :data-active="theme.mode === m.value"
          @click="theme.setMode(m.value)"
        >
          {{ m.label }}
        </button>
      </div>
    </section>

    <section class="section">
      <p class="tiny-label">your places on this device</p>
      <p class="hint">
        Places you add are saved in this browser only — no account, no server.
        Export them as a file to share or move them.
      </p>
      <ul class="my-places">
        <li v-for="p in placesStore.userPlaces" :key="p.id">
          <span>{{ p.name }}</span>
          <span class="tiny-label">{{ CATEGORY_LABELS[p.category] }}</span>
          <button class="btn-ghost" @click="placesStore.removePlace(p.id)">Remove</button>
        </li>
        <li v-if="placesStore.userPlaces.length === 0" class="hint">None yet. Long-press the map to add one.</li>
      </ul>
      <div class="actions">
        <button class="btn-ghost" @click="onExport">Export file</button>
        <button class="btn-ghost" @click="fileEl?.click()">Import file</button>
        <input ref="fileEl" type="file" accept="application/json" class="visually-hidden" @change="onImportFile" />
      </div>
    </section>

    <section class="section">
      <p class="tiny-label">about</p>
      <p class="hint">
        uni-compass is free, open source, and works fully offline. It never contacts
        any server — your location and searches stay on this device.
      </p>
    </section>
  </SheetShell>
</template>

<style scoped>
h2 { font-size: 18px; }
.section { margin-top: 18px; }
.modes { display: flex; gap: 8px; margin-top: 8px; }
.hint { color: var(--ink-2); font-size: 13px; line-height: 1.5; }
.my-places { list-style: none; padding: 0; margin: 10px 0; }
.my-places li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--hairline);
  font-size: 14px;
}
.my-places li span:first-child { flex: 1; font-weight: 600; }
.actions { display: flex; gap: 10px; }
</style>
