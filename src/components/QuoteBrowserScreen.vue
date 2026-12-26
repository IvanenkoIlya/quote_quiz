<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useTemplateRef } from 'vue'
import { vFocus } from '../lib/focus'
import { sortByTime } from '../lib/quiz'
import { store } from '../store'
import type { QuizExport } from '../types/quiz-export'
import QuoteCard from './QuoteCard.vue'

const props = defineProps<{ quizExport: QuizExport }>()

const nextButton = useTemplateRef('nextButton')
const index = ref(0)
const quotes = computed(() => sortByTime(props.quizExport.quotes))
const quote = computed(() => quotes.value[index.value]!)
const isLast = computed(() => index.value + 1 === quotes.value.length)

function close() {
  store.screen = 'quote-summary'
}

function previous() {
  if (index.value === 0) return
  index.value--
  // "Previous" is about to be disabled, which would lose the keyboard focus.
  if (index.value === 0) nextButton.value?.focus()
}

function next() {
  if (!isLast.value) index.value++
}

/** Left and right turn the page here, instead of moving between buttons. */
function onKeydown(event: KeyboardEvent) {
  if (event.ctrlKey || event.altKey || event.metaKey) return
  if (event.key === 'ArrowLeft') previous()
  else if (event.key === 'ArrowRight') next()
  else return
  event.preventDefault()
}

// `capture` makes this run before the app-wide arrow navigation.
onMounted(() => window.addEventListener('keydown', onKeydown, { capture: true }))
onUnmounted(() => window.removeEventListener('keydown', onKeydown, { capture: true }))
</script>

<template>
  <div class="top-bar">
    <p>Quote {{ index + 1 }} of {{ quotes.length }}</p>
    <button type="button" @click="close">Back to recap</button>
  </div>

  <!-- Fills the free space, so the buttons stay put from quote to quote. -->
  <div class="quote">
    <QuoteCard :quote="quote" :people="quizExport.people" revealed />
  </div>

  <div class="actions">
    <button type="button" :disabled="index === 0" @click="previous">Previous</button>
    <button
      ref="nextButton"
      v-focus
      type="button"
      class="primary"
      @click="isLast ? close() : next()"
    >
      {{ isLast ? 'Back to recap' : 'Next' }}
    </button>
  </div>
</template>

<style scoped>
.quote {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  width: 100%;
}

/* The avatars fade while the text fades out and the box resizes. See QuoteCard.vue. */
@media (prefers-reduced-motion: no-preference) {
  .quote {
    --reveal-time: 0.25s;
  }
}
</style>
