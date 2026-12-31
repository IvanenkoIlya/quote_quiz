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
/** Null if these are everyone's quotes. */
const personId = store.browsedPersonId
const quotes = computed(() =>
  sortByTime(
    props.quizExport.quotes.filter((quote) => personId === null || quote.person_id === personId),
  ),
)
const quote = computed(() => quotes.value[index.value]!)
const isLast = computed(() => index.value + 1 === quotes.value.length)

function close() {
  store.screen = 'quote-picker'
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
    <button type="button" @click="close">Back to people</button>
  </div>

  <!-- Fills the free space, so the buttons stay put from quote to quote. -->
  <div class="quote">
    <QuoteCard :quote="quote" :people="quizExport.people" revealed />
  </div>

  <div class="actions">
    <button type="button" :disabled="index === 0" @click="previous">Previous</button>
    <!-- Always has room for the highest number, so the buttons stay put. -->
    <p class="count" :style="{ minWidth: `${2 * String(quotes.length).length + 1}ch` }">
      {{ index + 1 }}/{{ quotes.length }}
    </p>
    <button
      ref="nextButton"
      v-focus
      type="button"
      class="primary"
      @click="isLast ? close() : next()"
    >
      {{ isLast ? 'Back to people' : 'Next' }}
    </button>
  </div>
</template>

<style scoped>
.count {
  align-self: center;
  color: var(--muted);
  font-size: 1.25rem;
  font-variant-numeric: tabular-nums;
}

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
