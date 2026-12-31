<script setup lang="ts">
import { computed } from 'vue'
import { vFocus } from '../lib/focus'
import { quotedPeople } from '../lib/quiz'
import { createRecap, getSlideId, summarize } from '../lib/recap'
import { changeFiles, openDetails, store } from '../store'
import type { QuizExport } from '../types/quiz-export'
import RankingAvatar from './RankingAvatar.vue'

const props = defineProps<{ quizExport: QuizExport }>()

const recap = computed(() => createRecap(props.quizExport, store.slideTexts))
const cards = computed(() => summarize(recap.value, store.slideTexts))
/** The most important one first, unlike in the recap. */
const rankings = computed(() => recap.value.filter((slide) => slide.kind === 'ranking').reverse())

/** Going back from a section's full list returns to that section. */
const openedId =
  store.details && (store.details.kind === 'stat' ? 'times' : getSlideId(store.details))
store.details = null
</script>

<template>
  <h1>
    {{ quizExport.server_name }} <span class="timeframe">{{ quizExport.timeframe }}</span>
  </h1>
  <p class="totals">
    {{ quizExport.quotes.length }} quotes from {{ quotedPeople(quizExport).length }} people
  </p>
  <div class="cards">
    <section v-for="ranking in rankings" :key="ranking.topic">
      <h2 data-one-line>{{ ranking.title }}</h2>
      <ol>
        <li v-for="({ person, quoted, headline, count }, i) in ranking.entries" :key="i">
          <RankingAvatar :person="person" :quoted="quoted" />
          <span class="name">{{ headline }}</span>
          <strong>{{ count }}{{ ranking.unit ? '×' : '' }}</strong>
        </li>
      </ol>
      <button
        v-focus="ranking.topic === openedId"
        type="button"
        class="open"
        :aria-label="`${ranking.title}: show everything`"
        @click="openDetails(ranking)"
      />
    </section>
    <section v-for="card in cards" :key="card.id">
      <h2 data-one-line>{{ card.title }}</h2>
      <ol>
        <li v-for="{ label, value } in card.rows" :key="label">
          <span class="name">{{ label }}</span>
          <strong class="value">{{ value }}</strong>
        </li>
      </ol>
      <button
        v-focus="card.id === openedId"
        type="button"
        class="open"
        :aria-label="`${card.title}: show everything`"
        @click="openDetails(card.slide)"
      />
    </section>
  </div>
  <div class="actions">
    <button type="button" @click="changeFiles">Change files</button>
    <button type="button" @click="store.screen = 'quote-browser'">Browse every quote</button>
    <button v-focus="!openedId" type="button" class="primary" @click="store.screen = 'settings'">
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

.cards {
  /* Four next to each other. */
  max-width: 76.5rem;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1rem;
}

/* Four of these fit next to each other. */
section {
  position: relative;
  width: 18.25rem;
  max-width: 100%;
  padding: 1.5rem 1.25rem;
  border-radius: 0.75rem;
  background: var(--surface);
}

/* Lies over the whole section, which can't be a button itself because it contains a list. */
.open {
  --fill: transparent;
  --fill-hover: rgb(255 255 255 / 6%);

  position: absolute;
  inset: 0;
  padding: 0;
  border-radius: inherit;
}

h2 {
  font-size: 1.35rem;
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
  gap: 0.75rem;
  font-size: 1.25rem;
}

.name {
  flex: 1;
  text-align: left;
  overflow-wrap: anywhere;
}

.value {
  text-align: right;
  overflow-wrap: anywhere;
}
</style>
