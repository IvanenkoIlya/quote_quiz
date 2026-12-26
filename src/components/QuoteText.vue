<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef, watch } from 'vue'

const props = defineProps<{ text: string }>()

const MAX_REM = 4
const MIN_REM = 1
const element = useTemplateRef('element')

/** Shrinks the quote until the whole page fits on screen, so the buttons are always visible. */
function fit() {
  if (!element.value) return
  const page = document.documentElement
  for (let size = MAX_REM; size >= MIN_REM; size -= 0.25) {
    element.value.style.fontSize = `${size}rem`
    if (page.scrollHeight <= page.clientHeight) break
  }
}

onMounted(() => {
  fit()
  window.addEventListener('resize', fit)
})
onUnmounted(() => window.removeEventListener('resize', fit))
watch(() => props.text, fit, { flush: 'post' })
</script>

<template>
  <blockquote ref="element">{{ text }}</blockquote>
</template>

<style scoped>
blockquote {
  max-width: 68rem;
  margin: 0;
  font-weight: 600;
  line-height: 1.3;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
</style>
