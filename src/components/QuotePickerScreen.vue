<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { describeEntry } from '../lib/details'
import { vFocus } from '../lib/focus'
import { pickPersonColors } from '../lib/person-colors'
import { quotedPeople } from '../lib/quiz'
import { plural, rankPeople } from '../lib/recap'
import { browseQuotes, store } from '../store'
import type { QuizExport } from '../types/quiz-export'
import ProfileCard from './ProfileCard.vue'

const props = defineProps<{ quizExport: QuizExport }>()

/** The most quoted person first. */
const cards = computed(() =>
  rankPeople(props.quizExport.people, (person) => person.quote_count).all.map((entry) => ({
    entry,
    details: describeEntry(props.quizExport, 'quoted', entry),
    count: plural(entry.count, 'quote'),
  })),
)
const colors = computed(() =>
  pickPersonColors(quotedPeople(props.quizExport), [], store.personColors),
)

/** The card in the middle. Coming back from someone's quotes, that's still theirs. */
const index = ref(
  Math.max(
    0,
    cards.value.findIndex(({ entry }) => entry.person.id === store.browsedPersonId),
  ),
)
const initialIndex = index.value

const track = useTemplateRef('track')

/** How big each card is, compared to the one before it on the way out from the middle. */
const SHRINK = 0.8
/** How much of a card is behind the one before it. Less beside the middle, to keep names in sight. */
const NEAR_OVERLAP = 0.08
const FAR_OVERLAP = 0.5

/** Puts a card next to the smaller or bigger ones around it. */
function placeCard(i: number) {
  const distance = Math.abs(i - index.value)
  // From the middle of the carousel to the middle of the card, in widths of a full-size card.
  let offset = 0
  for (let d = 1; d <= distance; d++) {
    const overlap = d === 1 ? NEAR_OVERLAP : FAR_OVERLAP
    offset += SHRINK ** (d - 1) / 2 + SHRINK ** d * (0.5 - overlap)
  }
  const x = Math.sign(i - index.value) * offset * 100
  return { zIndex: -distance, transform: `translateX(${x}%) scale(${SHRINK ** distance})` }
}

/** Focuses the card as well, so that Enter opens the one in the middle. */
function move(step: number) {
  const target = index.value + step
  if (target < 0 || target >= cards.value.length) return
  index.value = target
  track.value!.children[target]!.querySelector('button')!.focus()
}
</script>

<template>
  <h1>Whose quotes?</h1>

  <!-- Left and right go from card to card here, instead of to the nearest button. -->
  <div
    class="carousel"
    @keydown.left.exact.prevent="move(-1)"
    @keydown.right.exact.prevent="move(1)"
  >
    <button
      type="button"
      class="arrow"
      aria-label="Previous person"
      :disabled="index === 0"
      @click="move(-1)"
    >
      ‹
    </button>
    <div class="viewport">
      <ul ref="track" class="track">
        <li
          v-for="({ entry, details, count }, i) in cards"
          :key="entry.person.id"
          :class="{ current: i === index }"
          :style="placeCard(i)"
        >
          <ProfileCard
            :entry="entry"
            :details="details"
            :count="count"
            :colors="colors"
            hide-quotes
          />
          <!-- Any other card moves to the middle first. Pressing the mouse doesn't focus it, or it
               would already be in the middle by the time of the click. -->
          <button
            v-focus="i === initialIndex"
            type="button"
            class="open"
            :aria-label="`${entry.headline}, ${count}: browse`"
            @focus="index = i"
            @mousedown.prevent
            @click="i === index ? browseQuotes(entry.person.id) : move(i - index)"
          />
        </li>
      </ul>
    </div>
    <button
      type="button"
      class="arrow"
      aria-label="Next person"
      :disabled="index + 1 === cards.length"
      @click="move(1)"
    >
      ›
    </button>
  </div>

  <div class="actions">
    <button type="button" @click="store.screen = 'quote-summary'">Back to recap</button>
    <button type="button" class="primary" @click="browseQuotes(null)">
      All {{ quizExport.quotes.length }} quotes in order
    </button>
  </div>
</template>

<style scoped>
.carousel {
  display: flex;
  align-items: center;
  gap: 1rem;
  width: 100%;
}

.arrow {
  flex: none;
  width: 3.5rem;
  height: 3.5rem;
  padding: 0 0 0.3rem;
  border-radius: 50%;
  font-size: 2rem;
  line-height: 1;
}

.viewport {
  flex: 1;
  min-width: 0;
  /* Room for the outline of the focused card, and for the shadows. */
  padding: 1.5rem 0;
  /* Unlike `hidden`, this can't be scrolled by focusing a card, which would move it twice. */
  overflow: clip;
  mask-image: linear-gradient(to right, transparent, black 6%, black 94%, transparent);
}

/* All of the cards start in the middle, and are moved from there. */
.track {
  display: grid;
  grid-template-columns: 24rem;
  justify-content: center;
  margin: 0;
  padding: 0;
  list-style: none;
  /* Keeps the cards in front of the page, whatever their order. */
  isolation: isolate;
}

li {
  position: relative;
  display: grid;
  grid-area: 1 / 1;
  border-radius: 1rem;
  background: var(--surface);
  text-align: left;
  box-shadow: 0 0 1.5rem rgb(0 0 0 / 40%);
  /* Not see-through, because of the cards behind it. */
  filter: brightness(0.55);
}

li:hover {
  filter: brightness(0.75);
}

li.current {
  filter: none;
}

@media (prefers-reduced-motion: no-preference) {
  li {
    transition: 0.3s ease;
    transition-property: transform, filter;
  }
}

/* Lies over the whole card, which can't be a button itself because of what's in it. */
.open {
  --fill: transparent;
  --fill-hover: rgb(255 255 255 / 6%);

  position: absolute;
  inset: 0;
  padding: 0;
  border-radius: inherit;
}
</style>
