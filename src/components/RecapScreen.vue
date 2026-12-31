<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { plural, type RecapSlide } from '../lib/recap'
import { endRecap, nextSlide } from '../store'
import BalanceChart from './BalanceChart.vue'
import BarChart from './BarChart.vue'
import ClockFace from './ClockFace.vue'
import ConfettiBurst from './ConfettiBurst.vue'
import CountUp from './CountUp.vue'
import PersonAvatar from './PersonAvatar.vue'
import QuoteCard from './QuoteCard.vue'
import RankingAvatar from './RankingAvatar.vue'

const props = defineProps<{ slide: RecapSlide; isLast: boolean }>()

/** How many parts of this slide appear one after another, by themselves. */
const steps = computed(() => {
  switch (props.slide.kind) {
    case 'ranking':
    case 'words':
      return props.slide.entries.length
    case 'facts':
      return props.slide.facts.length
    case 'stat':
    case 'balance':
      return 1
    default:
      return 0
  }
})
const step = ref(0)

const buttonText = computed(() => {
  if (props.slide.kind === 'intro') return 'Start the recap'
  return props.isLast ? 'See everything' : 'Next'
})

/** When a stat has its answer, for all of them alike, as a multiple of `--time`. */
const ANSWER = 4

/** The rest of the timing is in milliseconds. This is from the title to the first part. */
const START = 1800
/** From one part to the next. */
const GAPS = { ranking: 2000, first: 3400, streaks: 2800, lengths: 4000 }
/** The same as `--time`. */
const TIME = 600

/** How long to wait before the next part. */
function getGap() {
  const { slide } = props
  if (step.value === 0) return START
  if (slide.kind === 'facts') return GAPS[slide.topic]
  if (slide.kind === 'ranking' || slide.kind === 'words') {
    // From the bottom to the top, with some more suspense before the winner.
    const next = slide.entries[steps.value - step.value - 1]!
    return next.place === 1 ? GAPS.first : GAPS.ranking
  }
  return 0
}

/** How long it takes until the last part is completely there. */
function getEnding() {
  switch (props.slide.kind) {
    case 'intro':
    case 'totals':
      return 2200
    case 'stat':
      return (ANSWER + 1) * TIME
    case 'balance':
      return (1.6 + (props.slide.entries.length - 1) * 0.4) * TIME
    default:
      return 1200
  }
}

const isDone = ref(false)
const button = ref<HTMLButtonElement>()
let timer: ReturnType<typeof setTimeout> | undefined

function revealNext() {
  if (step.value < steps.value) {
    timer = setTimeout(() => {
      step.value++
      revealNext()
    }, getGap())
  } else {
    timer = setTimeout(finish, getEnding())
  }
}

async function finish() {
  isDone.value = true
  await nextTick()
  // So that Enter works, unless the keyboard is already used for something else.
  if (document.activeElement === document.body) button.value?.focus()
}

onMounted(revealNext)
onUnmounted(() => clearTimeout(timer))

/** A double press would otherwise skip a slide. */
let isPressed = false
function advance() {
  if (isPressed) return
  isPressed = true
  nextSlide()
}

/** Holding Enter would otherwise run through the whole recap. */
function ignoreRepeat(event: KeyboardEvent) {
  if (event.repeat) event.preventDefault()
}

/** Rankings start from the bottom. */
function entryShown(position: number) {
  return step.value >= steps.value - position
}
</script>

<template>
  <div class="top-bar">
    <button type="button" @click="endRecap">Skip to the end</button>
  </div>

  <div class="stage" aria-live="polite">
    <div class="slide" :class="{ waiting: step < steps && step === 0 }">
      <header :class="{ intro: slide.kind === 'intro' }">
        <h1>{{ slide.title }}</h1>
        <p v-if="slide.kind !== 'totals'" class="teaser">{{ slide.teaser }}</p>
      </header>

      <div v-if="slide.kind === 'intro'" class="cast">
        <PersonAvatar
          v-for="(person, i) in slide.people"
          :key="person.id"
          class="member"
          :person="person"
          :style="{ '--order': i / slide.people.length }"
        />
      </div>

      <div v-else-if="slide.kind === 'totals'" class="totals">
        <p><CountUp class="number" :value="slide.quoteCount" /> quotes</p>
        <p><CountUp class="number" :value="slide.personCount" /> people</p>
      </div>

      <template v-else-if="slide.kind === 'stat'">
        <ClockFace v-if="slide.clockHours" :hours="slide.clockHours" :shown="step > 0" />
        <BarChart v-else :bars="slide.bars" :shown="step > 0" />
        <div class="winners">
          <!-- Waits for the bars to finish growing, or the clock to stop. -->
          <div
            v-for="winner in slide.winners"
            :key="winner.headline + winner.detail"
            class="winner hideable"
            :class="{ shown: step > 0 }"
            :style="{ '--wait': ANSWER }"
          >
            <p class="headline">{{ winner.headline }}</p>
            <p class="detail">{{ winner.detail }}</p>
          </div>
        </div>
      </template>

      <div v-else-if="slide.kind === 'facts'" class="facts" data-min-text="1.5">
        <div
          v-for="({ label, headline, detail, quote }, i) in slide.facts"
          :key="label"
          class="fact hideable"
          :class="{ shown: step > i, 'quote-fact': quote }"
          :style="{ '--wait': i === 0 ? 0.6 : 0 }"
        >
          <p class="fact-label">
            {{ label }}
            <span v-if="quote && detail" class="fact-detail">• {{ detail }}</span>
          </p>
          <QuoteCard
            v-if="quote"
            class="fact-card"
            :quote="quote"
            :people="slide.people"
            revealed
          />
          <template v-else>
            <p class="headline">{{ headline }}</p>
            <p class="fact-detail">{{ detail }}</p>
          </template>
        </div>
      </div>

      <BalanceChart
        v-else-if="slide.kind === 'balance'"
        :entries="slide.entries"
        :shown="step > 0"
      />

      <ol v-else-if="slide.kind === 'words'">
        <li
          v-for="({ word, count, speakers, place }, i) in slide.entries"
          :key="word"
          class="hideable"
          :class="{ shown: entryShown(i), first: place === 1 }"
          :style="{ '--wait': step === 1 ? 0.6 : 0 }"
        >
          <span class="place" :class="`place-${place}`">{{ place }}</span>
          <span class="name">
            {{ word }}
            <span class="speakers">said by {{ speakers }} people</span>
          </span>
          <strong>{{ plural(count, 'quote') }}</strong>
          <ConfettiBurst v-if="place === 1 && entryShown(i)" />
        </li>
      </ol>

      <ol v-else>
        <li
          v-for="({ person, quoted, headline, count: quotes, place }, i) in slide.entries"
          :key="i"
          class="hideable"
          :class="{ shown: entryShown(i), first: place === 1 }"
          :style="{ '--wait': step === 1 ? 0.6 : 0 }"
        >
          <span class="place" :class="`place-${place}`">{{ place }}</span>
          <RankingAvatar :person="person" :quoted="quoted" />
          <span class="name">{{ headline }}</span>
          <strong>{{ slide.unit ? plural(quotes, slide.unit) : quotes }}</strong>
          <ConfettiBurst v-if="place === 1 && entryShown(i)" />
        </li>
      </ol>
    </div>
  </div>

  <!-- Has its place from the start, so that nothing moves when it appears. -->
  <button
    ref="button"
    type="button"
    class="primary next"
    :class="{ ready: isDone }"
    :disabled="!isDone"
    @click="advance"
    @keydown.enter="ignoreRepeat"
  >
    {{ buttonText }}
  </button>
</template>

<style scoped>
.next {
  visibility: hidden;
  opacity: 0;
}

.next.ready {
  visibility: visible;
  opacity: 1;
  transition:
    opacity var(--reveal-time) ease,
    background-color 0.17s ease;
}

.stage {
  /* All delays are multiples of this, through --wait. */
  --time: 0.6s;

  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  width: 100%;
  /* Cuts off the invisible part of a slide that's waiting. */
  overflow: clip;
}

@media (prefers-reduced-motion: reduce) {
  .stage {
    --time: 0s;
  }
}

.slide {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2rem;
  width: 100%;
  transition: transform calc(var(--time) * 1.2) ease-in-out;
}

/* Everything has its final size from the start, so nothing is resized during the reveal. Until
   then the slide is moved down to put its title in the middle: by half the slide, minus about
   half the title. */
.slide.waiting {
  transform: translateY(calc(50% - 4rem));
}

header {
  max-width: 64rem;
  animation: arrive calc(var(--time) * 1.5) ease-out backwards;
}

@keyframes arrive {
  from {
    opacity: 0;
    transform: scale(0.9);
  }
}

.teaser {
  margin-top: 0.75rem;
  color: var(--muted);
  font-size: 1.75rem;
}

.intro h1 {
  font-size: 6rem;
}

.intro .teaser {
  font-size: 2.25rem;
}

.cast {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1rem;
  max-width: 64rem;
}

/* One after another, but it takes as long for a big group as for a small one. */
.member {
  /* The avatar is twice this. */
  font-size: 2.25rem;
  animation: pop var(--time) cubic-bezier(0.2, 1.3, 0.4, 1)
    calc(var(--time) * (1 + 1.5 * var(--order))) backwards;
}

@keyframes pop {
  from {
    opacity: 0;
    transform: translateY(1.5rem) scale(0.5);
  }
}

.totals {
  display: flex;
  gap: 6rem;
  font-size: 2rem;
}

.number {
  display: block;
  color: var(--accent-light);
  font-size: 8rem;
  font-weight: 700;
  line-height: 1.1;
}

.winners {
  display: flex;
  justify-content: center;
  gap: 4rem;
  width: 100%;
}

.winner {
  min-width: 0;
}

.headline {
  font-size: 3rem;
  font-weight: 700;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.detail {
  color: var(--muted);
  font-size: 1.75rem;
  overflow-wrap: anywhere;
}

ol {
  --gold: #ffd43b;
  --silver: #cfd8e3;
  --bronze: #e0914f;

  display: grid;
  gap: 1rem;
  width: min(100%, 52rem);
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  align-items: center;
  gap: 1.5rem;
  padding: 0.75rem 2rem;
  border: 0.15rem solid transparent;
  border-radius: 0.75rem;
  background: var(--surface);
  font-size: 2rem;
}

li.first {
  /* When the row has mostly appeared. */
  --delay: calc(var(--time) * (var(--wait) + 0.4));

  position: relative;
  /* The confetti goes over the other rows. */
  z-index: 1;
  border-color: var(--gold);
  font-size: 2.75rem;
}

li.first.shown {
  animation: glow calc(var(--time) * 4) ease-out var(--delay);
}

@keyframes glow {
  15% {
    box-shadow: 0 0 3rem 0.5rem var(--gold);
  }
}

/* Quotes take up the whole width. */
.facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.25rem 1rem;
  width: min(100%, 64rem);
}

.fact {
  padding: 1rem 2rem;
  border-radius: 0.75rem;
  background: var(--surface);
}

.quote-fact,
.fact:only-child {
  grid-column: 1 / -1;
}

/* The card has its own box. */
.quote-fact {
  padding: 0;
  background: none;
}

.fact-label {
  color: var(--accent-light);
  font-size: 1.25rem;
  font-weight: 700;
}

.fact .fact-card {
  --avatar-size: 5rem;

  width: 100%;
  margin-top: 0.4rem;
}

.fact .headline {
  font-size: 2.5rem;
}

.fact-detail {
  color: var(--muted);
  font-size: 1.25rem;
  font-weight: 400;
}

.speakers {
  display: block;
  color: var(--muted);
  font-size: 1.25rem;
}

.place {
  width: 1ch;
  font-weight: 700;
}

.place-1 {
  color: var(--gold);
}

.place-2 {
  color: var(--silver);
}

.place-3 {
  color: var(--bronze);
}

.name {
  flex: 1;
  text-align: left;
  overflow-wrap: anywhere;
}

strong {
  white-space: nowrap;
}
</style>
