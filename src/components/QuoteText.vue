<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { fitPage } from '../lib/fit-page'

const props = defineProps<{ text: string }>()

// The size is chosen there: as large as possible, with the whole page still on screen.
onMounted(fitPage)
watch(() => props.text, fitPage, { flush: 'post' })
</script>

<template>
  <blockquote data-fit-text>{{ text }}</blockquote>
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
