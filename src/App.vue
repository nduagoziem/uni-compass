<script setup lang="ts">
import MapRoot from '@/components/MapRoot.vue'
</script>

<template>
  <MapRoot />
</template>

<style>
/* global leaflet z-index harmonization with app chrome */
.leaflet-pane { z-index: 10; }
.leaflet-top, .leaflet-bottom { z-index: 900; }
</style>
