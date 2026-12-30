<script setup lang="ts">
import { computed, watch } from 'vue'
import { vFocus } from '../lib/focus'
import { OPTION_COUNT, quotedPeople } from '../lib/quiz'
import { closeExport, store } from '../store'
import type { QuizExport } from '../types/quiz-export'
import OptionPicker from './OptionPicker.vue'
import PersonAvatar from './PersonAvatar.vue'

const props = defineProps<{ quizExport: QuizExport }>()

const STEP = 5

/** People with a picture first, then alphabetical. Not by quote count, which would be a spoiler. */
const people = computed(() =>
  quotedPeople(props.quizExport).sort(
    (a, b) =>
      Number(b.avatar_url !== null) - Number(a.avatar_url !== null) || a.name.localeCompare(b.name),
  ),
)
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

/** Uses the typed number, or the nearest one that's possible. Anything else is undone. */
function typeCount(event: Event) {
  const input = event.target as HTMLInputElement
  const text = input.value.trim()
  if (/^\d+$/.test(text)) {
    store.allQuestions = false
    store.questionCount = Math.max(1, Math.min(Number(text), availableQuotes.value))
  }
  // Vue only updates the box if the count changed, which it may not have.
  input.value = String(store.questionCount)
}

/** So that typing replaces the number. */
function selectText(event: Event) {
  ;(event.target as HTMLInputElement).select()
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

  <div class="columns">
    <section>
      <h2>Who's in the quiz?</h2>
      <div class="people">
        <div class="list" data-scroll-box>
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
          </button>
        </div>
      </div>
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
        <input
          type="text"
          inputmode="numeric"
          autocomplete="off"
          aria-label="Number of questions"
          :value="store.questionCount"
          @change="typeCount"
          @focus="selectText"
          @click="selectText"
        />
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
      <p v-if="enoughPeople" class="note">{{ availableQuotes }} quotes available</p>
      <p v-else class="warning" role="alert">
        Pick at least {{ OPTION_COUNT }} people, so every question has {{ OPTION_COUNT }} answers.
      </p>

      <div class="options">
        <OptionPicker
          v-model="store.mix"
          label="Mix"
          :options="[
            {
              value: 'even',
              label: 'Even',
              description: 'Everyone comes up about equally often, however many quotes they have.',
            },
            {
              value: 'random',
              label: 'Random',
              description: 'Picks any quotes, so people with more quotes come up more often.',
            },
          ]"
        />
        <OptionPicker
          v-model="store.order"
          label="Order"
          :options="[
            { value: 'shuffled', label: 'Shuffled', description: 'Mixes up old and new quotes.' },
            {
              value: 'chronological',
              label: 'Oldest first',
              description: 'Goes from the oldest quote to the newest.',
            },
          ]"
        />
        <OptionPicker
          v-model="store.hints"
          label="Hints"
          :options="[
            {
              value: true,
              label: 'On',
              description:
                'Adds a hint button. It shows when the quote was said, then who quoted it.',
            },
            { value: false, label: 'Off', description: 'No hints, just the quote and the names.' },
          ]"
        />
      </div>
    </section>
  </div>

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

.columns {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: center;
  gap: 2rem 5rem;
  width: 100%;
}

.people {
  min-width: 20rem;
  max-width: min(100%, 40rem);
  padding: 0.5rem;
  border-radius: 1rem;
  background: var(--surface);
}

/* Separate from the box around it, so that the scroll bar stays clear of the rounded corners.
   Everyone gets the width of the longest name. */
.list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  /* Cuts a row in half when there are more people, to show that the list scrolls. */
  max-height: 20rem;
  padding: 0.5rem 0.75rem 0.5rem 0.25rem;
  overflow-y: auto;
  scrollbar-color: var(--muted) transparent;
}

.person {
  display: flex;
  flex: none;
  align-items: center;
  gap: 1rem;
  padding: 0.4rem 1.5rem 0.4rem 0.5rem;
  border-radius: 3rem;
  text-align: left;
}

.person,
.person > * {
  transition: 0.2s ease;
  transition-property: border-color, background-color, opacity;
}

/* On top of the border, because the list would cut off an outline around it. */
.person:focus-visible {
  outline-offset: -0.25rem;
}

.person[aria-pressed='true'] {
  --fill: var(--raised);
  --fill-hover: var(--control);
  border-color: var(--accent-light);
}

/* Darkens the contents instead of the whole pill, so the keyboard outline stays bright. */
.person[aria-pressed='false'] {
  --fill-hover: var(--sunken);
  /* Slightly darker than the box. */
  --fill: color-mix(in srgb, var(--surface), var(--sunken) 40%);
}

.person[aria-pressed='false'] > * {
  opacity: 0.25;
}

.name {
  flex: 1;
  overflow-wrap: anywhere;
}

.warning {
  /* Wraps instead of making the column wider, which would move everything sideways. */
  width: 100%;
  contain: inline-size;
  color: var(--error-light);
}

.options {
  display: grid;
  gap: 1rem;
  width: 100%;
  margin-top: 1rem;
}

.stepper {
  display: flex;
  align-items: center;
  gap: 1.5rem;
}

.all[aria-pressed='true'] {
  --fill: var(--raised);
  border-color: var(--accent-light);
}

.stepper input {
  width: 6rem;
  padding: 0.25rem;
  border: 0.15rem solid transparent;
  border-radius: 0.5rem;
  background: var(--sunken);
  color: inherit;
  font-family: inherit;
  text-align: center;
  font-size: 3rem;
  font-weight: 700;
  line-height: 1;
}
</style>
