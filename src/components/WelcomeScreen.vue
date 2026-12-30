<script setup lang="ts">
import { vFocus } from '../lib/focus'
import { startQuiz, store } from '../store'
import type { QuizExport } from '../types/quiz-export'

defineProps<{ quizExport: QuizExport }>()
</script>

<template>
  <h1>
    Quotes quiz for {{ quizExport.server_name }}
    <span class="timeframe">{{ quizExport.timeframe }}</span>
  </h1>
  <p class="tagline">Who said it?</p>
  <div class="actions">
    <button type="button" @click="store.screen = 'settings'">Back to settings</button>
    <button v-focus type="button" class="primary" @click="startQuiz">Start the quiz</button>
  </div>
</template>

<style scoped>
h1 {
  max-width: 64rem;
  font-size: 5rem;
}

.timeframe {
  color: var(--accent-light);
}

.tagline {
  font-size: 2rem;
}
</style>
