<script setup lang="ts">
import { computed } from 'vue'
import { vFocus } from '../lib/focus'
import { store } from '../store'

const skippedCount = computed(() => store.questions.length - store.answeredCount)
</script>

<template>
  <h1>Quiz results</h1>
  <p class="score">{{ store.correctCount }} / {{ store.answeredCount }}</p>
  <p class="note">
    quotes guessed correctly<template v-if="skippedCount">, {{ skippedCount }} skipped</template>
  </p>
  <button v-focus type="button" class="primary" @click="store.screen = 'quote-summary'">
    See the quotes recap
  </button>
</template>

<style scoped>
.score {
  color: var(--accent-light);
  font-size: 8rem;
  font-weight: 700;
  line-height: 1;
}
</style>
