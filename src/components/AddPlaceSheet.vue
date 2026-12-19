<script setup lang="ts">
import { ref, computed } from 'vue'
import SheetShell from '@/components/SheetShell.vue'
import { useUiStore } from '@/stores/ui'
import { usePlacesStore } from '@/stores/places'
import { CATEGORY_LABELS, PLACE_CATEGORIES, type PlaceCategory } from '@/types'

const ui = useUiStore()
const placesStore = usePlacesStore()

const name = ref('')
const note = ref('')
const category = ref<PlaceCategory>('spot')
const position = computed(() => ui.pendingPosition)

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

function save(): void {
  if (!name.value.trim() || !position.value) return
  void placesStore.addPlace({
    id: `u-${Date.now()}-${slug(name.value)}`,
    name: name.value.trim(),
    category: category.value,
    note: note.value.trim() || undefined,
    position: position.value,
    by: 'you',
    updatedAt: Date.now(),
  })
  ui.showToast('Place saved on this device.')
  ui.closeSheet()
}
</script>

<template>
  <SheetShell @close="ui.closeSheet()">
    <h2>Add a place</h2>
    <p class="hint">
      Tap the exact spot on the map first, then name it. It stays on this device
      (export it from Settings to share).
    </p>

    <div v-if="!position" class="pick-state">
      <p class="hint">No spot captured. Close this and long-press the map to pick one.</p>
      <button class="btn-primary" @click="ui.closeSheet()">Close</button>
    </div>

    <div v-else class="form">
      <label class="field">
        <span class="tiny-label">name</span>
        <input v-model="name" type="text" placeholder="e.g. Engineering back gate" />
      </label>

      <label class="field">
        <span class="tiny-label">what is it</span>
        <select v-model="category">
          <option v-for="c in PLACE_CATEGORIES" :key="c" :value="c">{{ CATEGORY_LABELS[c] }}</option>
        </select>
      </label>

      <label class="field">
        <span class="tiny-label">note (optional)</span>
        <textarea v-model="note" rows="2" placeholder="e.g. Quiet study spot, opens 7am" />
      </label>

      <p class="tiny-label">at {{ position.lat.toFixed(5) }}, {{ position.lng.toFixed(5) }}</p>

      <button class="btn-primary" :disabled="!name.trim()" @click="save">Save place</button>
    </div>
  </SheetShell>
</template>

<style scoped>
h2 { font-size: 18px; }
.hint { color: var(--ink-2); font-size: 13px; line-height: 1.5; }
.pick-state { margin: 20px 0; display: flex; justify-content: center; }
.form { display: flex; flex-direction: column; gap: 14px; margin-top: 12px; }
.field { display: flex; flex-direction: column; gap: 6px; }
.field input, .field select, .field textarea {
  font: inherit;
  color: var(--ink);
  background: var(--bg-inset);
  border: 1px solid var(--hairline);
  border-radius: 10px;
  padding: 12px 14px;
  outline: none;
}
.field input:focus, .field select:focus, .field textarea:focus { border-color: var(--hairline-strong); }
</style>
