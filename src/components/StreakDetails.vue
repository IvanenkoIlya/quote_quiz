<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef } from 'vue'
import { coversSeveralYears, datedQuotes, describeDays } from '../lib/calendar'
import { listQuotes } from '../lib/details'
import { plural } from '../lib/recap'
import { findRuns, pickNotable, type Run } from '../lib/streaks'
import type { QuizExport } from '../types/quiz-export'
import QuoteList from './QuoteList.vue'
import YearBar from './YearBar.vue'

const props = defineProps<{ quizExport: QuizExport }>()

const dated = computed(() => datedQuotes(props.quizExport.quotes))
const runs = computed(() => {
  const { streaks, silences } = findRuns(dated.value)
  return { streaks: pickNotable(streaks), silences: pickNotable(silences) }
})
const lists = computed(() =>
  [
    { title: 'Streaks', kind: 'streak', runs: runs.value.streaks },
    { title: 'Silences', kind: 'silence', runs: runs.value.silences },
  ].filter((list) => list.runs.length > 0),
)
const all = computed(() => lists.value.flatMap((list) => list.runs))
const years = computed(() => {
  const found = dated.value.map((quote) => Number(quote.timestamp.slice(0, 4)))
  const first = Math.min(...found)
  return Array.from({ length: Math.max(...found) - first + 1 }, (_, i) => first + i)
})
const severalYears = computed(() => coversSeveralYears(dated.value))

/** Shallow, because it's compared with the runs themselves. */
const selected = shallowRef<Run>(all.value[0]!)
const quotes = computed(() => listQuotes(selected.value.quotes, props.quizExport.people))

const columns = useTemplateRef('columns')

/** Also shows it in its list, which may be scrolled somewhere else. */
async function selectInBar(run: Run) {
  selected.value = run
  await nextTick()
  columns.value?.querySelector('.row[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
}

function describeDates({ start, end }: Run) {
  return describeDays(start, end, severalYears.value)
}

function describeRun(run: Run) {
  return `${run.days} days ${run.kind === 'streak' ? 'in a row' : 'of silence'}`
}

function describeFully(run: Run) {
  const text = `${describeRun(run)}, ${describeDates(run)}`
  return run.kind === 'streak' ? `${text} • ${plural(run.quotes.length, 'quote')}` : text
}
</script>

<template>
  <div class="details">
    <YearBar
      :years="years"
      :runs="all"
      :selected="selected"
      :describe="describeFully"
      @select="selectInBar"
    />

    <div ref="columns" class="columns">
      <section v-for="list in lists" :key="list.kind" class="box">
        <h2>{{ list.title }}</h2>
        <ol data-scroll-box>
          <!-- What's further down is out of sight, so it doesn't have to wait longer. -->
          <li v-for="(run, i) in list.runs" :key="run.start" :style="{ '--order': Math.min(i, 8) }">
            <button
              type="button"
              class="row"
              :aria-pressed="run === selected"
              @click="selected = run"
            >
              <span class="swatch" :class="run.kind" />
              <strong>{{ run.days }} days</strong>
              <span class="dates">{{ describeDates(run) }}</span>
            </button>
          </li>
        </ol>
      </section>

      <div class="box story" aria-live="polite">
        <!-- The key fades between runs, and makes the new quotes start from the top. -->
        <Transition name="fade" mode="out-in">
          <div :key="`${selected.kind} ${selected.start}`" class="run">
            <h2>{{ describeRun(selected) }}</h2>
            <p class="note">
              {{ describeDates(selected) }}
              <template v-if="selected.kind === 'streak'">
                • {{ plural(quotes.length, 'quote') }}
              </template>
            </p>
            <QuoteList
              :quotes="quotes"
              :title="selected.kind === 'streak' ? 'Quotes' : 'Before and after the silence'"
            />
          </div>
        </Transition>
      </div>
    </div>
  </div>
</template>

<style scoped>
.details {
  display: grid;
  gap: 1rem;
  width: 100%;
  max-width: 76rem;
  text-align: left;
}

/* The same size whatever is chosen, so that nothing moves. */
.columns {
  display: flex;
  gap: 1rem;
  height: 21rem;
}

.box {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  padding: 0.75rem;
  border-radius: 1rem;
  background: var(--surface);
}

.story {
  flex: none;
  width: 32rem;
}

@media (prefers-reduced-motion: no-preference) {
  .story {
    --reveal-time: 0.15s;
  }

  /* One by one, from the top. */
  .columns li {
    animation: appear 0.3s ease calc(var(--order) * 0.08s) backwards;
  }
}

.run {
  display: flex;
  flex-direction: column;
  height: 100%;
}

h2 {
  padding: 0 0.25rem;
  font-size: 1.35rem;
}

.note {
  padding: 0 0.25rem;
}

ol {
  display: grid;
  flex: 1;
  align-content: start;
  gap: 0.4rem;
  min-height: 0;
  margin: 0.6rem 0 0;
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
  padding: 0.35rem 0.75rem 0.35rem 0.5rem;
  font-size: 1.1rem;
  text-align: left;
}

.row[aria-pressed='true'] {
  --fill: var(--raised);
  border-color: var(--accent-light);
}

/* On top of the border, because the list would cut off an outline around it. */
.row:focus-visible {
  outline-offset: -0.25rem;
}

.row strong {
  flex: 1;
  white-space: nowrap;
}

.dates {
  color: var(--muted);
  font-size: 1rem;
}

/* The same colors as in the bar. */
.swatch {
  align-self: stretch;
  width: 0.4rem;
  border-radius: 0.2rem;
}

.streak {
  background: var(--streak);
}

.silence {
  background: var(--silence);
}
</style>
