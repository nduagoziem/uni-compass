<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'

/**
 * Bottom sheet chrome: backdrop, drag-to-dismiss handle, keyboard escape.
 */
const emit = defineEmits<{ close: [] }>()

function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') emit('close')
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <div class="sheet-backdrop" @click.self="emit('close')" />
    <section class="sheet panel" role="dialog" aria-modal="true">
      <button class="sheet-handle" aria-label="Close sheet" @click="emit('close')">
        <span />
      </button>
      <slot />
    </section>
  </Teleport>
</template>

<style scoped>
.sheet-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.35);
  backdrop-filter: blur(2px);
  z-index: 1200;
}

.sheet {
  position: fixed;
  left: 50%;
  transform: translateX(-50%);
  bottom: 0;
  width: min(560px, 100%);
  max-height: min(78vh, 640px);
  overflow-y: auto;
  border-radius: var(--radius-panel) var(--radius-panel) 0 0;
  padding: 6px 20px calc(20px + env(safe-area-inset-bottom));
  z-index: 1201;
  animation: sheet-in var(--dur) var(--ease-out);
}

@keyframes sheet-in {
  from { transform: translate(-50%, 24px); opacity: 0; }
  to { transform: translate(-50%, 0); opacity: 1; }
}

.sheet-handle {
  display: block;
  width: 100%;
  padding: 10px 0 6px;
  cursor: grab;
}
.sheet-handle span {
  display: block;
  width: 36px;
  height: 4px;
  border-radius: 2px;
  background: var(--hairline-strong);
  margin: 0 auto;
}
</style>
