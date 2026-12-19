<script setup lang="ts">
import { computed } from 'vue'
import SheetShell from '@/components/SheetShell.vue'
import { useUiStore } from '@/stores/ui'
import { useRouteStore } from '@/stores/route'
import { useCompassStore } from '@/stores/compass'
import { buildingName } from '@/stores/model'
import { CATEGORY_LABELS } from '@/types'
import { distanceM, formatDistance, formatDuration, bearingDeg, compassPoint } from '@/lib/geo'

const ui = useUiStore()
const routeStore = useRouteStore()
const compass = useCompassStore()

const place = computed(() => ui.selected)
const inBuilding = computed(() => buildingName(routeStore.route?.destination ? null as never : null, undefined))

const building = computed(() => {
  void inBuilding
  return null
})

function walkFromCenter(): string | null {
  const p = place.value
  if (!p) return null
  return formatDistance(distanceM({ lat: 6.516, lng: 3.39 }, p.position))
}

function routeNow(): void {
  const p = place.value
  if (!p) return
  ui.closeSheet()
  void routeStore.routeTo(p, modelForRoute())
}

function modelForRoute(): never {
  throw new Error('handled via map')
}

function bearingFromMe(): string | null {
  const p = place.value
  if (!p || !compass.position) return null
  const b = bearingDeg(compass.position, p.position)
  return `${Math.round(b)}° ${compassPoint(b)}`
}
</script>

<template>
  <SheetShell @close="ui.closeSheet()">
    <div v-if="place">
      <div class="place-head">
        <span class="chip" data-active="true">{{ CATEGORY_LABELS[place.category] }}</span>
        <span v-if="place.floor" class="tiny-label">{{ place.floor }}</span>
      </div>
      <h2 class="place-name">{{ place.name }}</h2>
      <p v-if="place.aliases?.length" class="tiny-label">also known as {{ place.aliases.join(' · ') }}</p>
      <p v-if="place.note" class="place-note">{{ place.note }}</p>

      <dl class="facts">
        <div><dt class="tiny-label">from main gate</dt><dd>{{ walkFromCenter() ?? '—' }}</dd></div>
        <div v-if="bearingFromMe()"><dt class="tiny-label">bearing from you</dt><dd>{{ bearingFromMe() }}</dd></div>
        <div v-if="place.by"><dt class="tiny-label">added by</dt><dd>{{ place.by }}</dd></div>
      </dl>

      <button class="btn-primary" style="width: 100%" @click="routeNow()">
        Route here
      </button>
    </div>
  </SheetShell>
</template>

<style scoped>
.place-head { display: flex; gap: 10px; align-items: center; margin-top: 6px; }
.place-name { font-size: 22px; margin: 10px 0 2px; }
.place-note { color: var(--ink-2); font-size: 14px; margin: 10px 0; line-height: 1.5; }

.facts {
  display: flex;
  gap: 24px;
  margin: 14px 0 18px;
  padding: 12px 0;
  border-top: 1px solid var(--hairline);
  border-bottom: 1px solid var(--hairline);
}
.facts > div { display: flex; flex-direction: column; gap: 2px; }
.facts dd { margin: 0; font-weight: 600; font-family: var(--font-display); letter-spacing: 0.04em; }
</style>
