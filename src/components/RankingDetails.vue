<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { describeEntry } from '../lib/details'
import { pickPersonColors } from '../lib/person-colors'
import { findOthers } from '../lib/pie'
import { quotedPeople } from '../lib/quiz'
import { plural, type RankingEntry, type RankingSlide } from '../lib/recap'
import { store } from '../store'
import type { QuizExport } from '../types/quiz-export'
import PersonAvatar from './PersonAvatar.vue'
import PieChart from './PieChart.vue'
import QuotingPairs from './QuotingPairs.vue'
import ProfileCard from './ProfileCard.vue'

const props = defineProps<{ slide: RankingSlide; quizExport: QuizExport }>()

const selectedIndex = ref(0)
const selected = computed(() => props.slide.all[selectedIndex.value]!)
const details = computed(() => describeEntry(props.quizExport, props.slide.topic, selected.value))

/** The slice or row under the mouse. */
const pointed = ref<number>()
/** The same as in the busiest month. Some people only added quotes, and were never quoted. */
const colors = computed(() =>
  pickPersonColors(
    quotedPeople(props.quizExport),
    props.slide.all.map((entry) => entry.person),
    store.personColors,
  ),
)

/** From here on, people share one slice of the pie. */
const othersStart = computed(() => findOthers(props.slide.all.map((entry) => entry.count)))

function describeCount(count: number) {
  return plural(count, props.slide.unit ?? 'quote')
}

const list = ref<HTMLElement>()

/** Their row may be out of sight, unlike when it's clicked itself. */
async function selectFromPie(index: number) {
  selectedIndex.value = index
  await nextTick()
  list.value!.children[index]!.scrollIntoView({ block: 'nearest' })
}

function select(entry: RankingEntry) {
  selectedIndex.value = props.slide.all.indexOf(entry)
}
</script>

<template>
  <div class="details" :class="{ tall: slide.topic === 'pairs' }">
    <QuotingPairs
      v-if="slide.topic === 'pairs'"
      class="chart"
      :entries="slide.all"
      :selected="selected"
      @select="select"
    />
    <div v-else class="chart box pie-box">
      <PieChart
        v-model:pointed="pointed"
        :entries="slide.all"
        :colors="colors"
        :others-start="othersStart"
        :selected="selectedIndex"
        :describe="describeCount"
        @select="selectFromPie"
      />
      <ol ref="list" class="list" data-scroll-box>
        <li v-for="(entry, i) in slide.all" :key="entry.person.id">
          <button
            type="button"
            class="row"
            :class="{ pointed: i === pointed }"
            :aria-pressed="i === selectedIndex"
            @mouseenter="pointed = i"
            @mouseleave="pointed = undefined"
            @click="selectedIndex = i"
          >
            <span
              class="swatch"
              :style="{ background: i < othersStart ? colors.get(entry.person.id) : undefined }"
            />
            <PersonAvatar :person="entry.person" />
            <span class="name">{{ entry.headline }}</span>
            <strong>{{ entry.count }}{{ slide.unit ? '×' : '' }}</strong>
          </button>
        </li>
      </ol>
    </div>

    <div class="story" aria-live="polite">
      <ProfileCard
        :entry="selected"
        :details="details"
        :count="describeCount(selected.count)"
        :colors="colors"
      />
    </div>
  </div>
</template>

<style scoped>
/* The same size whatever is chosen, so that nothing moves. */
.details {
  display: flex;
  gap: 1.5rem;
  width: 100%;
  max-width: 76rem;
  height: 27rem;
  text-align: left;
}

/* Has no text below the title. */
.details.tall {
  height: 29rem;
}

.box {
  padding: 0.75rem;
  border-radius: 1rem;
  background: var(--surface);
}

.chart {
  flex: 1;
  min-width: 0;
}

.pie-box {
  display: flex;
  align-items: center;
  gap: 1rem;
}

/* Separate from the box around it, so that the scroll bar stays clear of the rounded corners. */
.list {
  display: grid;
  flex: 1;
  align-content: start;
  gap: 0.4rem;
  min-width: 0;
  height: 100%;
  margin: 0;
  padding: 0 0.5rem 0 0;
  overflow-y: auto;
  scrollbar-color: var(--muted) transparent;
  list-style: none;
}

.row {
  --fill: var(--background);
  --fill-hover: var(--raised);

  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.3rem 0.75rem 0.3rem 0.5rem;
  font-size: 1.1rem;
  text-align: left;
}

.row.pointed {
  --fill: var(--raised);
}

.row[aria-pressed='true'] {
  --fill: var(--raised);
  border-color: var(--accent-light);
}

/* On top of the border, because the list would cut off an outline around it. */
.row:focus-visible {
  outline-offset: -0.25rem;
}

.name {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

/* Gray for the people in the slice for others. */
.swatch {
  background: var(--control-hover);
  flex: none;
  align-self: stretch;
  width: 0.4rem;
  border-radius: 0.2rem;
}

.row strong {
  min-width: 2.5ch;
  text-align: right;
}

.story {
  flex: none;
  width: 27rem;
  border-radius: 1rem;
  background: var(--surface);
}

@media (prefers-reduced-motion: no-preference) {
  .story {
    --reveal-time: 0.15s;
  }
}
</style>
