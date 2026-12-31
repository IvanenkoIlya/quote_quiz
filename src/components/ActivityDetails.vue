<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { createCalendar, describePeriod } from '../lib/calendar'
import { pickPersonColors } from '../lib/person-colors'
import { plural, rankPeriod, type StatSlide } from '../lib/recap'
import { store } from '../store'
import BarChart from './BarChart.vue'
import ClockChart from './ClockChart.vue'
import HeatMap from './HeatMap.vue'
import PersonAvatar from './PersonAvatar.vue'

/** The slide can change. Whatever they have in common then stays as it is. */
const props = defineProps<{ slide: StatSlide }>()

/** Starts with the busiest one. */
const period = ref(getBusiest())
watch(
  () => props.slide,
  () => (period.value = getBusiest()),
)

function getBusiest() {
  return props.slide.bars.find((bar) => bar.isTop)!.period
}

/** The last one that was chosen, because a weekday isn't in any year. */
const year = ref(
  Math.max(...props.slide.quotes.map((quote) => Number(quote.timestamp.slice(0, 4)))),
)
watch(
  period,
  () => {
    if (/^\d/.test(period.value)) year.value = Number(period.value.slice(0, 4))
  },
  { immediate: true },
)
const weekday = computed(() =>
  period.value.startsWith('weekday-') ? Number(period.value.split('-')[1]) : undefined,
)
const days = computed(() => createCalendar(props.slide.quotes, year.value))
const ranking = computed(() => rankPeriod(props.slide, period.value))
const colors = computed(() =>
  pickPersonColors(
    props.slide.people.filter((person) => person.quote_count > 0),
    [],
    store.personColors,
  ),
)
/** Who was quoted in the selected month, in the same order as in the list. */
const parts = computed(() =>
  ranking.value.lists[0]!.entries.map(({ person, headline, count }) => ({
    label: headline,
    count,
    color: colors.value.get(person.id)!,
  })),
)
</script>

<template>
  <div class="details">
    <Transition name="fade" mode="out-in">
      <div v-if="slide.clockHours" class="charts clock">
        <ClockChart
          class="clock-chart"
          :bars="slide.bars"
          :selected="period"
          :parts="parts"
          @select="period = $event"
        />
        <p class="note">AM inside, PM outside • Pick a bar to see who was behind it</p>
      </div>
      <div v-else class="charts">
        <BarChart
          class="chart"
          :bars="slide.bars"
          shown
          counts
          :selected="period"
          :parts="parts"
          @select="period = $event"
        />
        <HeatMap :days="days" :selected="period" :weekday="weekday" @select="period = $event" />
      </div>
    </Transition>

    <div class="people" aria-live="polite">
      <!-- The keys fade between periods, and make the new lists start from the top. -->
      <Transition name="fade" mode="out-in">
        <h2 :key="period">
          {{ describePeriod(period) }}
          <span class="note">{{ plural(ranking.count, 'quote') }}</span>
        </h2>
      </Transition>
      <section v-for="(list, i) in ranking.lists" :key="list.title">
        <h3>{{ list.title }}</h3>
        <Transition name="fade" mode="out-in">
          <ol :key="period" data-scroll-box>
            <li v-for="{ person, headline, count } in list.entries" :key="person.id">
              <!-- The same color as in the split bar. -->
              <span v-if="i === 0" class="swatch" :style="{ background: colors.get(person.id) }" />
              <PersonAvatar :person="person" />
              <span class="name">{{ headline }}</span>
              <strong>{{ count }}</strong>
            </li>
            <li v-if="!list.entries.length" class="note">Unknown</li>
          </ol>
        </Transition>
      </section>
    </div>
  </div>
</template>

<style scoped>
.details {
  display: flex;
  align-items: stretch;
  gap: 2rem;
  width: 100%;
  /* The days are square, so a very wide window would also make them too tall. */
  max-width: 76rem;
}

.charts {
  display: grid;
  flex: 1;
  align-content: space-between;
  gap: 1.5rem;
  min-width: 0;
}

.chart {
  --chart-height: 13rem;

  max-width: none;
}

.clock {
  justify-items: center;
  gap: 0;
}

.clock-chart {
  width: 27.5rem;
}

/* The same size whatever is chosen, so that nothing moves. */
.people {
  display: grid;
  flex: none;
  gap: 0.75rem;
  width: 22rem;
}

/* Fades out and then in, so this is half of the whole change. */
@media (prefers-reduced-motion: no-preference) {
  .details {
    --reveal-time: 0.15s;
  }
}

h2 .note {
  display: block;
  margin-top: 0.25rem;
  font-size: 1.1rem;
  font-weight: 400;
}

section {
  padding: 0.6rem 0.5rem 0.5rem 1rem;
  border-radius: 0.75rem;
  background: var(--surface);
}

h3 {
  margin: 0;
  font-size: 1.1rem;
  text-align: left;
}

ol {
  display: grid;
  align-content: start;
  gap: 0.4rem;
  /* Cuts a row in half when there are more people, to show that the list scrolls. */
  height: 9.1rem;
  margin: 0.4rem 0 0;
  padding: 0 0.5rem 0 0;
  overflow-y: auto;
  scrollbar-color: var(--muted) transparent;
  list-style: none;
}

li {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 1.1rem;
}

.swatch {
  flex: none;
  align-self: stretch;
  width: 0.4rem;
  border-radius: 0.2rem;
}

.name {
  flex: 1;
  text-align: left;
  overflow-wrap: anywhere;
}
</style>
