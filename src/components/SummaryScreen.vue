<script setup lang="ts">
import { computed } from 'vue'
import { vFocus } from '../lib/focus'
import { reset } from '../store'
import type { QuizExport } from '../types/quiz-export'

const props = defineProps<{ quizExport: QuizExport }>()

const quotedCount = computed(() => props.quizExport.people.filter((p) => p.quote_count > 0).length)
const onlyAddedCount = computed(() => props.quizExport.people.length - quotedCount.value)
</script>

<template>
  <h1>{{ quizExport.server_name }}</h1>
  <p class="timeframe">{{ quizExport.timeframe }}</p>
  <dl>
    <div>
      <dt>Quotes</dt>
      <dd>{{ quizExport.quotes.length }}</dd>
    </div>
    <div>
      <dt>People quoted</dt>
      <dd>{{ quotedCount }}</dd>
    </div>
    <div v-if="onlyAddedCount">
      <dt>Only added quotes</dt>
      <dd>{{ onlyAddedCount }}</dd>
    </div>
  </dl>
  <button type="button" v-focus @click="reset">Load a different file</button>
</template>

<style scoped>
.timeframe {
  color: var(--accent);
  font-size: 2rem;
}

dl {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1.5rem;
  margin: 0;
}

dl > div {
  display: flex;
  flex-direction: column-reverse;
  min-width: 13rem;
  padding: 1.5rem;
  border-radius: 1rem;
  background: var(--surface);
}

dt {
  color: var(--muted);
}

dd {
  margin: 0;
  font-size: 4rem;
  font-weight: 700;
  line-height: 1.1;
}
</style>
