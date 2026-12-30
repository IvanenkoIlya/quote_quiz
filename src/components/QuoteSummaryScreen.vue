<script setup lang="ts">
import { computed } from 'vue'
import { vFocus } from '../lib/focus'
import { quotedPeople } from '../lib/quiz'
import { closeExport, store } from '../store'
import type { Person, QuizExport } from '../types/quiz-export'
import PersonAvatar from './PersonAvatar.vue'

const props = defineProps<{ quizExport: QuizExport }>()

const TOP_COUNT = 3

function top(field: 'quote_count' | 'quotes_added') {
  return props.quizExport.people
    .filter((person: Person) => person[field] > 0)
    .sort((a, b) => b[field] - a[field])
    .slice(0, TOP_COUNT)
    .map((person) => ({ person, count: person[field] }))
}

/** Covers everyone in the file, including people left out of the quiz. */
const rankings = computed(() => [
  { title: 'Most quoted', entries: top('quote_count') },
  { title: 'Added the most quotes', entries: top('quotes_added') },
])
</script>

<template>
  <h1>
    {{ quizExport.server_name }} <span class="timeframe">{{ quizExport.timeframe }}</span>
  </h1>
  <p class="totals">
    {{ quizExport.quotes.length }} quotes from {{ quotedPeople(quizExport).length }} people
  </p>
  <div class="rankings">
    <section v-for="ranking in rankings" :key="ranking.title">
      <h2>{{ ranking.title }}</h2>
      <ol>
        <li v-for="{ person, count } in ranking.entries" :key="person.id">
          <PersonAvatar :person="person" />
          <span class="name">{{ person.name }}</span>
          <strong>{{ count }}</strong>
        </li>
      </ol>
    </section>
  </div>
  <div class="actions">
    <button type="button" @click="closeExport">Load a different file</button>
    <button type="button" @click="store.screen = 'quote-browser'">Browse every quote</button>
    <button v-focus type="button" class="primary" @click="store.screen = 'settings'">
      Play again
    </button>
  </div>
</template>

<style scoped>
.timeframe {
  color: var(--accent-light);
}

.totals {
  font-size: 1.75rem;
}

.rankings {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 2rem;
}

section {
  width: 26rem;
  max-width: 100%;
  padding: 1.5rem;
  border-radius: 0.75rem;
  background: var(--surface);
}

ol {
  display: grid;
  gap: 1rem;
  margin: 1.5rem 0 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  align-items: center;
  gap: 1rem;
  font-size: 1.5rem;
}

.name {
  flex: 1;
  text-align: left;
  overflow-wrap: anywhere;
}
</style>
