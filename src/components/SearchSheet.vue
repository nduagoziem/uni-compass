<script setup lang="ts">
import { computed, ref } from 'vue'
import SheetShell from '@/components/SheetShell.vue'
import { useUiStore } from '@/stores/ui'
import { useRouteStore } from '@/stores/route'
import { useCompassStore } from '@/stores/compass'
import { searchIndex } from '@/lib/boot'
import { CATEGORY_LABELS, type Place } from '@/types'
import { distanceM } from '@/lib/geo'

const ui = useUiStore()
const routeStore = useRouteStore()
const compass = useCompassStore()

const query = ref('')
const inputEl = ref<HTMLInputElement | null>(null)

const hits = computed(() => searchIndex.query(query.value, 8))

const quickChips = [
  { label: 'Food', q: 'food' },
  { label: 'Library', q: 'library' },
  { label: 'ATM', q: 'cash' },
  { label: 'Restroom', q: 'toilet' },
  { label: 'Water', q: 'water' },
  { label: 'Clinic', q: 'doctor' },
]

function distanceLabel(p: Place): string | null {
  const pos = compass.position
  if (!pos) return null
  return `${Math.round(distanceM(pos, p.position))} m`
}

function choose(p: Place): void {
  ui.openPlace(p)
  void routeStore.routeTo(p, {
    meta: { name: '', center: { lat: 0, lng: 0 }, zoom: 17, bounds: [0, 0, 0, 0] },
    buildings: [], areas: [], walkways: [], places: [],
  } as never)
}
</script>

<template>
  <SheetShell @close="ui.closeSheet()">
    <h2>Find a place</h2>
    <p class="tiny-label">Search by name, nickname, or what you need</p>

    <input
      ref="inputEl"
      v-model="query"
      type="search"
      class="search-input"
      placeholder="e.g. TLT, food, library, Mama T…"
      autocomplete="off"
      spellcheck="false"
      autofocus
    />

    <div v-if="query.trim() === ''" class="chips-row">
      <button v-for="chip in quickChips" :key="chip.q" class="chip" @click="query = chip.q">
        {{ chip.label }}
      </button>
    </div>

    <ul class="results">
      <li v-for="hit in hits" :key="hit.place.id">
        <button class="result" @click="choose(hit.place)">
          <span class="result-cat tiny-label">{{ CATEGORY_LABELS[hit.place.category] }}</span>
          <span class="result-name">{{ hit.place.name }}</span>
          <span v-if="hit.place.aliases?.length" class="tiny-label">“{{ hit.place.aliases[0] }}”</span>
          <span v-if="distanceLabel(hit.place)" class="result-dist">{{ distanceLabel(hit.place) }}</span>
        </button>
      </li>
      <li v-if="query.trim() !== '' && hits.length === 0" class="no-results">
        Nothing matches “{{ query }}”. Try a nickname or a category like “food”.
      </li>
    </ul>
  </SheetShell>
</template>

<style scoped>
h2 { font-size: 18px; margin-bottom: 2px; }

.search-input {
  width: 100%;
  margin: 12px 0;
  padding: 14px 16px;
  font: inherit;
  font-size: 16px;
  color: var(--ink);
  background: var(--bg-inset);
  border: 1px solid var(--hairline);
  border-radius: 10px;
  outline: none;
  transition: border-color var(--dur-fast);
}
.search-input:focus { border-color: var(--hairline-strong); }
.search-input::placeholder { color: var(--ink-3); }

.chips-row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }

.results { list-style: none; margin: 0; padding: 0; }
.result {
  display: grid;
  grid-template-columns: auto 1fr auto;
  grid-template-areas: 'cat name dist' 'cat alias dist';
  column-gap: 10px;
  align-items: baseline;
  width: 100%;
  text-align: left;
  padding: 12px 4px;
  border-bottom: 1px solid var(--hairline);
  transition: background-color var(--dur-fast);
}
.result:hover { background: var(--bg-panel-2); }
.result-cat { grid-area: cat; }
.result-name { grid-area: name; font-weight: 600; }
.result-name + .tiny-label { grid-area: alias; }
.result-dist { grid-area: dist; font-family: var(--font-mono); font-size: 12px; color: var(--ink-2); }
.no-results { padding: 18px 4px; color: var(--ink-2); font-size: 14px; }
</style>
