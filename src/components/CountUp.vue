<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const props = defineProps<{ value: number }>()

const DURATION = 1500

const shown = ref(0)
let frame = 0

onMounted(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    shown.value = props.value
    return
  }
  const start = performance.now()
  const update = (now: number) => {
    const progress = Math.min(1, Math.max(0, now - start) / DURATION)
    // Slows down towards the end.
    shown.value = Math.round(props.value * (1 - (1 - progress) ** 3))
    if (progress < 1) frame = requestAnimationFrame(update)
  }
  frame = requestAnimationFrame(update)
})
onUnmounted(() => cancelAnimationFrame(frame))
</script>

<template>
  <span class="count">{{ shown }}</span>
</template>

<style scoped>
/* Digits of equal width, so the text around it doesn't shake. */
.count {
  font-variant-numeric: tabular-nums;
}
</style>
