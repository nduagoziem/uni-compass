<script setup lang="ts">
import { onMounted, ref, watch, onBeforeUnmount, computed } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useThemeStore } from '@/stores/theme'
import { useRouteStore } from '@/stores/route'
import { useCompassStore } from '@/stores/compass'
import { useUiStore } from '@/stores/ui'
import { usePlacesStore } from '@/stores/places'
import { buildCampusModel, type CampusModel } from '@/lib/model'
import { Canvas3DLayer, type MapTheme } from '@/map/Canvas3DLayer'
import { compassPoint, bearingDeg } from '@/lib/geo'
import SearchSheet from '@/components/SearchSheet.vue'
import PlaceSheet from '@/components/PlaceSheet.vue'
import SettingsSheet from '@/components/SettingsSheet.vue'
import AddPlaceSheet from '@/components/AddPlaceSheet.vue'

const theme = useThemeStore()
const routeStore = useRouteStore()
const compass = useCompassStore()
const ui = useUiStore()
const placesStore = usePlacesStore()

const container = ref<HTMLDivElement | null>(null)
let map: L.Map | null = null
let layer: Canvas3DLayer | null = null
let model: CampusModel | null = null

function mapThemeFor(resolved: 'light' | 'dark'): MapTheme {
  const dark = resolved === 'dark'
  return {
    bg: dark ? '#0b0b0c' : '#ebebee',
    land: dark ? '#131315' : '#ffffff',
    building: dark ? '#3a3a3e' : '#c2c2c7',
    buildingTop: dark ? '#1b1b1e' : '#ffffff',
    buildingSide: dark ? '#4a4a50' : '#55555a',
    path: dark ? '#c2c2c7' : '#242427',
    outline: dark ? '#dcdce0' : '#000000',
    highlight: dark ? '#ffffff' : '#000000',
    route: dark ? '#ffffff' : '#000000',
    text: dark ? '#f4f4f6' : '#131315',
    hairline: dark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.14)',
  }
}

onMounted(async () => {
  await placesStore.load()
  model = buildCampusModel(placesStore.userPlaces)

  map = L.map(container.value!, {
    center: model.meta.center,
    zoom: model.meta.zoom,
    zoomControl: false,
    attributionControl: true,
    maxBounds: L.latLngBounds(
      L.latLng(model.meta.bounds[0]!, model.meta.bounds[1]!),
      L.latLng(model.meta.bounds[2]!, model.meta.bounds[3]!),
    ),
    maxBoundsViscosity: 0.9,
    preferCanvas: true,
  })
  map.attributionControl.setPrefix('uni-compass · local data · no network')

  layer = new Canvas3DLayer({
    heightScale: 1,
    lightAzimuth: 315,
    theme: mapThemeFor(theme.resolved),
    highlightIds: new Set<string>(),
  })
  layer.setData({ buildings: model.buildings, areas: model.areas, walkways: model.walkways })
  layer.addTo(map)

  syncMarkers()

  map.on('click', (e: L.LeafletMouseEvent) => {
    void handleMapClick(e.latlng)
  })

  // long-press (600 ms) on empty ground starts the add-place flow
  let pressTimer: number | null = null
  const clearPress = (): void => {
    if (pressTimer !== null) {
      window.clearTimeout(pressTimer)
      pressTimer = null
    }
  }
  map.on('mousedown', (e: L.LeafletMouseEvent) => {
    clearPress()
    pressTimer = window.setTimeout(() => {
      if (!model) return
      let nearPlace = false
      for (const p of model.places) {
        if (map!.distance(L.latLng(p.position), e.latlng) < 40) {
          nearPlace = true
          break
        }
      }
      if (!nearPlace) ui.openAddAt({ lat: e.latlng.lat, lng: e.latlng.lng })
    }, 600)
  })
  map.on('mouseup mouseout movestart dragstart zoomstart', clearPress)
  map.on('contextmenu', (e: L.LeafletMouseEvent) => {
    ui.openAddAt({ lat: e.latlng.lat, lng: e.latlng.lng })
  })

  if (routeStore.route) layer.setRoute(routeStore.route.waypoints.map((w) => [w.lng, w.lat] as [number, number]))
})

function syncMarkers(): void {
  if (!layer || !model) return
  layer.setMarkers(model.places.map((p: { position: { lat: number; lng: number }; name: string }) => ({ latlng: [p.position.lat, p.position.lng] as L.LatLngExpression, label: p.name })))
}

async function handleMapClick(latlng: L.LatLng): Promise<void> {
  if (!model) return
  // nearest place within 40 m opens the place sheet
  let best: { place: (typeof model.places)[number]; d: number } | null = null
  for (const p of model.places) {
    const d = map!.distance(L.latLng(p.position), latlng)
    if (!best || d < best.d) best = { place: p, d }
  }
  if (best && best.d < 40) ui.openPlace(best.place)
}

watch(() => theme.resolved, (resolved) => {
  layer?.setOptions({ theme: mapThemeFor(resolved) })
})

watch(() => routeStore.route, (route) => {
  if (!layer) return
  layer.setRoute(route ? route.waypoints.map((w) => [w.lng, w.lat] as [number, number]) : null)
})

watch(() => placesStore.userPlaces, () => {
  if (!model) return
  model = buildCampusModel(placesStore.userPlaces)
  layer?.setData({ buildings: model.buildings, areas: model.areas, walkways: model.walkways })
  syncMarkers()
}, { deep: true })

// live compass rotation: rotate map canvas or show dial? We rotate a bezel element.
const bezel = ref<HTMLDivElement | null>(null)
const headingLabel = ref('')
watch(() => compass.smoothed, (h) => {
  if (h !== null && bezel.value) {
    bezel.value.style.transform = `rotate(${-h}deg)`
    headingLabel.value = `${Math.round(h)}° ${compassPoint(h)}`
  }
})

function toggleCompass(): void {
  if (ui.compassOpen) {
    ui.compassOpen = false
    compass.stop()
  } else {
    void compass.start().then((ok) => {
      ui.compassOpen = true
      if (compass.unsupported) ui.showToast('No orientation sensor — using map-up mode.')
      else if (!ok) ui.showToast('Motion permission denied — using map-up mode.')
    })
  }
}

function focusDestination(): void {
  if (!routeStore.destination || !map) return
  map.setView([routeStore.destination.position.lat, routeStore.destination.position.lng], Math.max(18, map.getZoom()), { animate: true })
}

function locateMe(): void {
  if (!compass.position || !map) {
    ui.showToast('Location not available yet — try again in a moment.')
    return
  }
  map.setView([compass.position.lat, compass.position.lng], Math.max(18, map.getZoom()), { animate: true })
  if (routeStore.destination) routeStore.setOrigin(compass.position)
}

function bearingFromMeToDestination(): number | null {
  if (!compass.position || !routeStore.destination) return null
  return bearingDeg(compass.position, routeStore.destination.position)
}

const sheetComponent = computed(() => {
  switch (ui.view) {
    case 'search': return SearchSheet
    case 'place': return PlaceSheet
    case 'settings': return SettingsSheet
    case 'add': return AddPlaceSheet
    default: return null
  }
})

onBeforeUnmount(() => {
  compass.stop()
  map?.remove()
})
</script>

<template>
  <div class="map-root">
    <div ref="container" class="map-container" aria-label="Campus map" role="application" />

    <!-- top bar: brand + search trigger + theme -->
    <header class="top-bar">
      <div class="brand panel">
        <span class="brand-mark" aria-hidden="true">◈</span>
        <div>
          <div class="brand-name">uni-compass</div>
          <div class="tiny-label">{{ model?.meta.name ?? '' }} · offline</div>
        </div>
      </div>
      <div class="top-actions">
        <button class="icon-btn" aria-label="Search places" @click="ui.openSearch()">⌕</button>
        <button class="icon-btn" aria-label="Cycle theme" @click="theme.cycle()">
          {{ theme.mode === 'system' ? '◐' : theme.resolved === 'dark' ? '☾' : '☀' }}
        </button>
        <button class="icon-btn" aria-label="Settings" @click="ui.openSettings()">≡</button>
      </div>
    </header>

    <!-- right rail: compass + locate -->
    <div class="right-rail">
      <button ref="bezel" class="icon-btn compass-btn" :data-active="ui.compassOpen" aria-label="Toggle walking compass" @click="toggleCompass">
        <span class="compass-needle" aria-hidden="true">▲</span>
      </button>
      <button class="icon-btn" aria-label="Locate me" @click="locateMe()">◉</button>
      <div v-if="compass.smoothed !== null" class="panel heading-readout">
        <span class="tiny-label">heading</span>
        <strong class="display">{{ headingLabel }}</strong>
      </div>
    </div>

    <!-- bottom: route summary -->
    <div v-if="routeStore.route && routeStore.destination" class="route-card panel">
      <div class="route-head">
        <div>
          <div class="tiny-label">route</div>
          <strong class="route-dest display">{{ routeStore.destination.name }}</strong>
        </div>
        <button class="icon-btn" aria-label="Clear route" @click="routeStore.clear()">✕</button>
      </div>
      <hr class="rule" />
      <div class="route-stats">
        <div><span class="tiny-label">distance</span><strong class="display">{{ Math.round(routeStore.route.distanceM) }} m</strong></div>
        <div><span class="tiny-label">walk</span><strong class="display">{{ Math.round(routeStore.route.durationS / 60) }} min</strong></div>
        <div v-if="bearingFromMeToDestination() !== null">
          <span class="tiny-label">bearing</span>
          <strong class="display">{{ Math.round(bearingFromMeToDestination()!) }}° {{ compassPoint(bearingFromMeToDestination()!) }}</strong>
        </div>
        <button class="btn-ghost" @click="focusDestination">Focus</button>
      </div>
      <div v-if="routeStore.error" class="tiny-label route-error">{{ routeStore.error }}</div>
    </div>

    <!-- search FAB -->
    <button v-if="ui.view === 'none'" class="btn-primary search-fab" @click="ui.openSearch()">
      Find a place
    </button>

    <Suspense>
      <template #default>
        <component
          :is="sheetComponent"
          :key="ui.view"
        />
      </template>
      <template #fallback><div /></template>
    </Suspense>

    <div v-if="ui.toast" class="toast panel" role="status">{{ ui.toast }}</div>
  </div>
</template>

<style scoped>
.map-root { position: relative; height: 100%; overflow: hidden; }
.map-container { position: absolute; inset: 0; background: var(--map-bg); }

.top-bar {
  position: absolute;
  top: max(12px, env(safe-area-inset-top));
  left: 12px;
  right: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  z-index: 1000;
  pointer-events: none;
}
.top-bar > * { pointer-events: auto; }

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
}
.brand-mark { font-size: 18px; }
.brand-name {
  font-family: var(--font-display);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  font-size: 13px;
}

.top-actions { display: flex; gap: 8px; }

.right-rail {
  position: absolute;
  right: 12px;
  bottom: calc(24px + env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
  z-index: 1000;
}

.compass-btn { position: relative; overflow: hidden; }
.compass-btn[data-active='true'] { background: var(--accent-surface); color: var(--accent-ink); }
.compass-needle { display: block; transition: transform var(--dur) var(--ease-out); }

.heading-readout {
  display: flex;
  flex-direction: column;
  padding: 8px 14px;
  gap: 2px;
  align-items: flex-end;
}

.route-card {
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: calc(16px + env(safe-area-inset-bottom));
  padding: 14px 16px;
  z-index: 1000;
  margin-right: 76px;
}
.route-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
.route-dest { font-size: 16px; }
.route-stats { display: flex; gap: 18px; align-items: center; margin-top: 8px; flex-wrap: wrap; }
.route-stats > div { display: flex; flex-direction: column; gap: 2px; }
.route-error { color: var(--ink-2); margin-top: 6px; }

.search-fab {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  bottom: calc(24px + env(safe-area-inset-bottom));
  z-index: 1000;
  box-shadow: var(--shadow-panel);
}

.toast {
  position: absolute;
  top: calc(64px + env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  padding: 10px 16px;
  z-index: 1100;
  font-size: 13px;
  white-space: nowrap;
}

@media (max-width: 560px) {
  .route-card { margin-right: 12px; bottom: calc(84px + env(safe-area-inset-bottom)); }
  .search-fab { bottom: calc(16px + env(safe-area-inset-bottom)); }
}
</style>
