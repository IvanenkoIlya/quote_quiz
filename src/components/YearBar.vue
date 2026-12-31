<script setup lang="ts">
import { shallowRef } from 'vue'
import { placeInYear, type Run } from '../lib/streaks'

/**
 * A bar for each year, with the streaks and silences where they happened. They pop in from left to
 * right.
 */
const props = defineProps<{
  years: number[]
  runs: Run[]
  selected: Run
  describe: (run: Run) => string
}>()
const emit = defineEmits<{ select: [run: Run] }>()

/** The one under the mouse, or with the keyboard focus. */
const pointed = shallowRef<Run>()

function findRuns(year: number) {
  // From left to right, which is also the order for the Tab key.
  return props.runs
    .flatMap((run) => {
      const place = placeInYear(run, year)
      return place ? { run, ...place } : []
    })
    .sort((a, b) => a.left - b.left)
}

function getMonths(year: number) {
  const first = Date.UTC(year, 0, 1)
  const length = Date.UTC(year + 1, 0, 1) - first
  return Array.from({ length: 12 }, (_, month) => ({
    name: new Date(2000, month).toLocaleString('en', { month: 'short' }),
    left: (Date.UTC(year, month, 1) - first) / length,
  }))
}
</script>

<template>
  <div class="box">
    <div v-for="year in years" :key="year" class="year">
      <span v-if="years.length > 1" class="name">{{ year }}</span>
      <div class="months">
        <span
          v-for="{ name, left } in getMonths(year)"
          :key="name"
          class="month"
          :style="{ left: `${left * 100}%` }"
          >{{ name }}</span
        >
        <div class="track">
          <button
            v-for="{ run, left, width } in findRuns(year)"
            :key="`${run.kind} ${run.start}`"
            type="button"
            class="run"
            :class="run.kind"
            :style="{ left: `${left * 100}%`, width: `${width * 100}%`, '--order': left }"
            :aria-label="describe(run)"
            :aria-pressed="run === selected"
            @click="emit('select', run)"
            @mouseenter="pointed = run"
            @mouseleave="pointed = undefined"
            @focus="pointed = run"
            @blur="pointed = undefined"
          />
        </div>
      </div>
    </div>
    <div class="footer">
      <span>{{ describe(pointed ?? selected) }}</span>
      <span class="legend" aria-hidden="true">
        <span class="swatch streak" /> Streak <span class="swatch silence" /> Silence
      </span>
    </div>
  </div>
</template>

<style scoped>
.box {
  padding: 0.75rem 1rem;
  border-radius: 1rem;
  background: var(--surface);
}

.year {
  display: flex;
  align-items: end;
  gap: 1rem;
}

.name {
  line-height: 2.75rem;
}

.months {
  position: relative;
  flex: 1;
  padding-top: 1.5rem;
}

.month {
  position: absolute;
  top: 0;
  /* Just far enough to meet the bar where its corner ends, for January. */
  height: 1.8rem;
  padding-left: 0.3rem;
  border-left: 0.1rem solid var(--control);
  color: var(--muted);
  font-size: 0.9rem;
}

.track {
  position: relative;
  height: 2.75rem;
  border-radius: 0.3rem;
  background: var(--sunken);
}

.run {
  position: absolute;
  top: 0;
  bottom: 0;
  padding: 0;
  /* A gap, for when a silence follows straight after a streak. */
  border: solid var(--sunken);
  border-width: 0 0.06rem;
  border-radius: 0.3rem;
}

.streak {
  --fill: var(--streak);
  --fill-hover: color-mix(in srgb, var(--streak), white 25%);

  background: var(--fill);
}

.silence {
  --fill: var(--silence);
  --fill-hover: color-mix(in srgb, var(--silence), white 25%);

  background: var(--fill);
}

.run[aria-pressed='true'],
.run:focus-visible {
  z-index: 1;
  outline: 0.15rem solid var(--accent-light);
  outline-offset: 0.1rem;
  /* A gap, because streaks have nearly the same color as the outline. */
  box-shadow: 0 0 0 0.1rem var(--sunken);
}

/* Bulges by the same amount however long it is, which scaling wouldn't do. */
.run[aria-pressed='true'] {
  top: -0.25rem;
  bottom: -0.25rem;
  border-width: 0;
}

@media (prefers-reduced-motion: no-preference) {
  .run {
    transition: 0.17s ease;
    transition-property: top, bottom, border-width, background-color;
    animation: var(--pop) calc(var(--order) * 0.7s) backwards;
  }
}

/* So that the keyboard's place is clear, also on the selected one. */
.run:focus-visible {
  outline-color: var(--text);
}

.footer {
  display: flex;
  justify-content: space-between;
  margin-top: 0.5rem;
  color: var(--muted);
  font-size: 1rem;
}

.legend {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.swatch {
  width: 0.8rem;
  height: 0.8rem;
  margin-left: 0.6rem;
  border-radius: 0.2rem;
}
</style>
