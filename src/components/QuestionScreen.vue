<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { vFocus } from '../lib/focus'
import type { Question } from '../lib/quiz'
import { endQuiz, nextQuestion, store } from '../store'
import type { Person } from '../types/quiz-export'
import PersonAvatar from './PersonAvatar.vue'
import QuoteCard from './QuoteCard.vue'

const props = defineProps<{
  question: Question
  /** A prop, because the store has already moved on while this page fades out. */
  index: number
  people: Person[]
}>()

const chosenId = ref<string | null>(null)
const revealed = computed(() => chosenId.value !== null)
/** The Next button waits for this, so a double press of Enter can't skip the reveal. */
const revealFinished = ref(false)
const correct = computed(() => chosenId.value === props.question.quote.person_id)
const isLast = computed(() => props.index + 1 === store.questions.length)

const HINTS = ['Hint: when was it said?', 'Hint: who quoted it?']
const hintsShown = ref(0)
const nextHint = computed(() =>
  store.hints && !revealed.value ? HINTS[hintsShown.value] : undefined,
)
const options = useTemplateRef('options')

function showHint() {
  if (!nextHint.value) return
  hintsShown.value++
  // The button goes away after the last hint, which would lose the keyboard focus.
  if (!nextHint.value) options.value?.querySelector('button')?.focus()
}

function choose(id: string) {
  if (revealed.value) return
  chosenId.value = id
  store.answeredCount++
  if (correct.value) store.correctCount++
}

function optionClass(id: string) {
  if (!revealed.value) return ''
  if (id === props.question.quote.person_id) return 'right'
  return id === chosenId.value ? 'wrong' : 'other'
}
</script>

<template>
  <div class="question">
    <div class="top-bar">
      <p>Question {{ index + 1 }} of {{ store.questions.length }}</p>
      <button type="button" @click="endQuiz">Skip quiz</button>
    </div>

    <!-- Takes all the space that the rest leaves, so the answers stay put whatever the card does. -->
    <div class="stage">
      <QuoteCard
        :quote="question.quote"
        :people="people"
        :revealed="revealed"
        :hints="hintsShown"
        @reveal-finished="revealFinished = true"
      />
    </div>

    <div ref="options" class="options">
      <button
        v-for="(person, position) in question.options"
        :key="person.id"
        v-focus="position === 0"
        type="button"
        :class="optionClass(person.id)"
        :disabled="revealed"
        @click="choose(person.id)"
      >
        <PersonAvatar :person="person" />
        <span class="name">{{ person.name }}</span>
      </button>
    </div>

    <div class="next">
      <Transition name="fade">
        <button v-if="revealFinished" v-focus type="button" class="primary" @click="nextQuestion">
          {{ isLast ? 'See the results' : 'Next question' }}
        </button>
        <button v-else-if="nextHint" type="button" @click="showHint">{{ nextHint }}</button>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
/* Tighter than other pages, to leave more room for long quotes. */
.question {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1;
  gap: 1.5rem;
  width: 100%;
}

.stage {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  width: 100%;
}

.options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
  width: min(100%, 56rem);
}

.options button {
  display: flex;
  align-items: center;
  gap: 1rem;
  --fill: var(--raised);
  --fill-hover: var(--control);
  padding-block: 0.75rem;
  font-size: 1.75rem;
  text-align: left;
  transition-property: border-color, background-color, color, opacity;
  transition-duration: var(--reveal-time);
}

/* Keeps the answer readable: disabled buttons are faded by default. */
.options button:disabled {
  opacity: 1;
}

.options button.right {
  --fill: var(--correct);
}

.options button.wrong {
  --fill: transparent;
  border-color: var(--error-light);
  color: var(--error-light);
}

.options button.other {
  opacity: 0.4;
}

.name {
  overflow-wrap: anywhere;
}

/* Always takes up space, so the page doesn't jump on the reveal. */
.next {
  height: 3.75rem;
}
</style>
