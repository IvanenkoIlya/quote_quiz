<script setup lang="ts">
import { computed, watch } from 'vue'
import { vFocus } from '../lib/focus'
import { OPTION_COUNT, quotedPeople } from '../lib/quiz'
import { closeExport, store } from '../store'
import type { QuizExport } from '../types/quiz-export'
import PersonAvatar from './PersonAvatar.vue'

const props = defineProps<{ quizExport: QuizExport }>()

const STEP = 5

const people = computed(() => quotedPeople(props.quizExport))
const availableQuotes = computed(
  () => props.quizExport.quotes.filter((q) => store.includedIds.includes(q.person_id)).length,
)
const enoughPeople = computed(() => store.includedIds.length >= OPTION_COUNT)

watch(availableQuotes, (available) => {
  // At least 1, so the count recovers after everyone has been deselected.
  const wanted = store.allQuestions ? available : store.questionCount
  store.questionCount = Math.max(1, Math.min(wanted, available))
})

function toggle(id: string) {
  store.includedIds = store.includedIds.includes(id)
    ? store.includedIds.filter((other) => other !== id)
    : [...store.includedIds, id]
}

/** Steps through 1, 5, 10, 15… and the maximum. */
function changeCount(direction: 1 | -1) {
  store.allQuestions = false
  const count = store.questionCount
  const next =
    direction === 1 ? (Math.floor(count / STEP) + 1) * STEP : (Math.ceil(count / STEP) - 1) * STEP
  store.questionCount = Math.max(1, Math.min(next, availableQuotes.value))
}

function chooseAll() {
  store.allQuestions = true
  store.questionCount = Math.max(1, availableQuotes.value)
}
</script>

<template>
  <h1>Quiz settings</h1>
  <p class="note">
    {{ quizExport.server_name }} · {{ quizExport.timeframe }} ·
    {{ quizExport.quotes.length }} quotes
  </p>

  <section>
    <h2>Who's in the quiz?</h2>
    <div class="people">
      <button
        v-for="person in people"
        :key="person.id"
        type="button"
        class="person"
        :aria-pressed="store.includedIds.includes(person.id)"
        @click="toggle(person.id)"
      >
        <PersonAvatar :person="person" />
        <span class="name">{{ person.name }}</span>
        <span class="count">{{ person.quote_count }}</span>
      </button>
    </div>
    <p v-if="!enoughPeople" class="warning" role="alert">
      Pick at least {{ OPTION_COUNT }} people, so every question has {{ OPTION_COUNT }} answers.
    </p>
  </section>

  <section>
    <h2>How many questions?</h2>
    <div class="stepper">
      <button
        type="button"
        aria-label="Fewer questions"
        :disabled="store.questionCount <= 1"
        @click="changeCount(-1)"
      >
        −
      </button>
      <output>{{ store.questionCount }}</output>
      <button
        type="button"
        aria-label="More questions"
        :disabled="store.questionCount >= availableQuotes"
        @click="changeCount(1)"
      >
        +
      </button>
      <button type="button" class="all" :aria-pressed="store.allQuestions" @click="chooseAll">
        All
      </button>
    </div>
    <p class="note">{{ availableQuotes }} quotes available</p>
  </section>

  <div class="actions">
    <button type="button" @click="closeExport">Load a different file</button>
    <button
      v-focus
      type="button"
      class="primary"
      :disabled="!enoughPeople"
      @click="store.screen = 'welcome'"
    >
      Continue
    </button>
  </div>
</template>

<style scoped>
section {
  display: grid;
  justify-items: center;
  gap: 1rem;
}

.people {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1rem;
  max-width: 64rem;
}

.person {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  max-width: 100%;
  padding: 0.5rem 1.25rem 0.5rem 0.5rem;
  border-radius: 3rem;
}

.person[aria-pressed='true'] {
  border-color: var(--accent);
  background: var(--surface);
}

.person[aria-pressed='false'] {
  border-style: dashed;
  color: var(--muted);
}

.person[aria-pressed='false'] .name {
  text-decoration: line-through;
}

.name {
  overflow-wrap: anywhere;
}

.count {
  color: var(--muted);
}

.warning {
  color: var(--error);
}

.stepper {
  display: flex;
  align-items: center;
  gap: 1.5rem;
}

.all[aria-pressed='true'] {
  border-color: var(--accent);
  background: var(--surface);
}

.stepper output {
  min-width: 3ch;
  font-size: 3rem;
  font-weight: 700;
  line-height: 1;
}
</style>
