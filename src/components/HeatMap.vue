<script setup lang="ts">
import { computed, ref } from 'vue'
import { describePeriod, LEVELS, type Day } from '../lib/calendar'
import { plural } from '../lib/recap'

const props = defineProps<{
  days: Day[]
  selected: string
  /** Makes this day of the week stand out, from 0 for Sunday. */
  weekday?: number
}>()
const emit = defineEmits<{ select: [date: string] }>()

const pointedDate = ref<string>()
const pointedDay = computed(() => props.days.find((day) => day.date === pointedDate.value))
const months = computed(() => props.days.filter((day) => day.date.endsWith('-01')))
const weekCount = computed(() => props.days.at(-1)!.week)

function describe(day: Day) {
  return `${describePeriod(day.date)}: ${day.count ? plural(day.count, 'quote') : 'no quotes'}`
}

/** For the whole calendar at once, instead of on each of its 365 days. */
function point(event: Event) {
  pointedDate.value = (event.target as HTMLElement).dataset.date
}
</script>

<template>
  <div class="heat-map">
    <div
      class="calendar"
      :style="{ '--weeks': weekCount }"
      @mouseover="point"
      @mouseleave="pointedDate = undefined"
      @focusin="point"
      @focusout="pointedDate = undefined"
    >
      <span
        v-for="month in months"
        :key="month.date"
        class="label"
        :style="{ gridArea: `1 / ${month.week + 1} / auto / span 4` }"
      >
        {{ describePeriod(month.date.slice(0, 7)).slice(0, 3) }}
      </span>
      <span class="label" style="grid-area: 3 / 1">Mon</span>
      <span class="label" style="grid-area: 5 / 1">Wed</span>
      <span class="label" style="grid-area: 7 / 1">Fri</span>
      <!-- Days without quotes can't be chosen, so the arrow keys skip them. -->
      <component
        :is="day.count ? 'button' : 'span'"
        v-for="day in days"
        :key="day.date"
        class="day"
        :class="[
          `level-${day.level}`,
          { dimmed: weekday !== undefined && day.weekday !== weekday + 1 },
        ]"
        :style="{ gridArea: `${day.weekday + 1} / ${day.week + 1}` }"
        :data-date="day.date"
        :type="day.count ? 'button' : undefined"
        :aria-label="day.count ? describe(day) : undefined"
        :aria-pressed="day.count ? day.date === selected : undefined"
        @click="day.count && emit('select', day.date)"
      />
    </div>
    <div class="footer">
      <span>{{
        pointedDay ? describe(pointedDay) : 'Pick a day or a bar to see who was behind it'
      }}</span>
      <span class="legend" aria-hidden="true">
        Less
        <span v-for="level in LEVELS + 1" :key="level" class="day" :class="`level-${level - 1}`" />
        More
      </span>
    </div>
  </div>
</template>

<style scoped>
.heat-map {
  width: 100%;
}

.calendar {
  display: grid;
  grid-template-columns: 2.25rem repeat(var(--weeks), minmax(0, 1fr));
  gap: 0.15rem;
}

.label,
.footer {
  color: var(--muted);
  font-size: 0.9rem;
}

/* Taller than a day, so it mustn't stretch the row it's in. */
.label {
  height: 0;
  line-height: 1rem;
  text-align: left;
  white-space: nowrap;
}

.label[style*='1 /'] {
  height: auto;
}

.day {
  aspect-ratio: 1;
  padding: 0;
  border: 0;
  border-radius: 0.2rem;
  background: var(--fill);
  transition: opacity 0.3s ease;
}

.dimmed {
  opacity: 0.25;
}

button.day {
  --fill-hover: var(--fill);

  transition:
    transform 0.17s ease,
    opacity 0.3s ease;
}

button.day:hover,
button.day:focus-visible,
button.day[aria-pressed='true'] {
  /* On top of everything around it. */
  position: relative;
  z-index: 1;
  outline: 0.15rem solid var(--accent-light);
  outline-offset: 0.1rem;
  /* A gap, because some squares have nearly the same color as the outline. */
  box-shadow: 0 0 0 0.1rem var(--background);
}

button.day[aria-pressed='true'] {
  transform: scale(1.3);
}

/* So that the keyboard's place is clear, also on the selected one. */
button.day:focus-visible {
  outline-color: var(--text);
}

.footer {
  display: flex;
  justify-content: space-between;
  margin-top: 0.5rem;
}

.legend {
  display: flex;
  align-items: center;
  gap: 0.2rem;
}

.legend .day {
  width: 0.8rem;
}
</style>
