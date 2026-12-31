<script setup lang="ts">
import { computed, ref } from 'vue'
import { getLevel } from '../lib/calendar'
import { plural, type RankingEntry } from '../lib/recap'
import type { Person } from '../types/quiz-export'
import PersonAvatar from './PersonAvatar.vue'

/**
 * Pairs: everyone has a row for who they quoted, and a column for who quoted them. The squares pop in
 * from the top left to the bottom right, along with the pictures beside them.
 */
const props = defineProps<{ entries: RankingEntry[]; selected: RankingEntry }>()
const emit = defineEmits<{ select: [entry: RankingEntry] }>()

interface Cell {
  quoter: Person
  quoted: Person
  /** Missing if there are no quotes. */
  entry?: RankingEntry
}

const highest = computed(() => Math.max(...props.entries.map((entry) => entry.count)))
const people = computed(() =>
  sortByTotal(props.entries.flatMap((entry) => [entry.person, entry.quoted!])),
)
const rows = computed(() =>
  people.value.map((quoter) => ({
    quoter,
    cells: people.value.map((quoted): Cell => ({
      quoter,
      quoted,
      entry: props.entries.find((e) => e.person.id === quoter.id && e.quoted!.id === quoted.id),
    })),
  })),
)
const pointed = ref<Cell>()

/** Everyone once. The people with the most quotes in all their pairs come first. */
function sortByTotal(people: Person[]) {
  const total = ({ id }: Person) =>
    props.entries
      .filter((entry) => entry.person.id === id || entry.quoted!.id === id)
      .reduce((sum, entry) => sum + entry.count, 0)
  return [...new Map(people.map((person) => [person.id, person])).values()].sort(
    (a, b) => total(b) - total(a),
  )
}

function describe({ quoter, quoted, entry }: Cell) {
  return entry
    ? `${entry.headline} ${plural(entry.count, 'time')}`
    : `${quoter.name} never quoted ${quoted.name}`
}

function point(cell: Cell) {
  // Quoting yourself has its own page.
  pointed.value = cell.quoter.id === cell.quoted.id ? undefined : cell
}
</script>

<template>
  <div class="quoting-grid" :style="{ '--count': people.length }">
    <div class="grid" @mouseleave="pointed = undefined" @focusout="pointed = undefined">
      <span class="axis columns">Was quoted →</span>
      <span class="axis rows">← Added quotes</span>
      <span
        v-for="(person, i) in people"
        :key="person.id"
        class="column-name"
        :style="{ gridColumn: i + 3, '--order': i / (2 * people.length) }"
      >
        <PersonAvatar class="picture" :person="person" />
        <span class="name">{{ person.name }}</span>
      </span>
      <template v-for="({ quoter, cells }, row) in rows" :key="quoter.id">
        <span class="row-name" :style="{ gridRow: row + 3, '--order': row / (2 * people.length) }">
          <PersonAvatar class="picture" :person="quoter" />
          <span class="name">{{ quoter.name }}</span>
        </span>
        <!-- Pairs without quotes can't be chosen, so the arrow keys skip them. -->
        <component
          :is="cell.entry ? 'button' : 'span'"
          v-for="(cell, column) in cells"
          :key="cell.quoted.id"
          class="cell"
          :class="[
            `level-${getLevel(cell.entry?.count ?? 0, highest)}`,
            { self: cell.quoter.id === cell.quoted.id },
          ]"
          :style="{
            gridArea: `${row + 3} / ${column + 3}`,
            '--order': (row + column) / (2 * people.length),
          }"
          :type="cell.entry ? 'button' : undefined"
          :aria-label="cell.entry ? describe(cell) : undefined"
          :aria-pressed="cell.entry ? cell.entry === selected : undefined"
          @mouseover="point(cell)"
          @focus="point(cell)"
          @click="cell.entry && emit('select', cell.entry)"
        >
          {{ cell.entry?.count }}
        </component>
      </template>
    </div>
    <p>{{ pointed && describe(pointed) }}</p>
  </div>
</template>

<style scoped>
.quoting-grid {
  /* Shrinks to fit however many people there are. */
  --width: min(4.5rem, 37rem / var(--count));
  --height: min(2.9rem, 20rem / var(--count));

  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
}

.grid {
  display: grid;
  flex: 1;
  grid-template-rows: 1.5rem 2.8rem repeat(var(--count), var(--height));
  grid-template-columns: 1.5rem 2.8rem repeat(var(--count), var(--width));
  /* As much as the names of the axes take on the other side, so that the squares are centered. */
  padding-right: 4.3rem;
  align-content: center;
}

.axis {
  color: var(--muted);
  font-size: 0.95rem;
  line-height: 1.5rem;
  text-align: center;
  white-space: nowrap;
}

.axis.columns {
  grid-area: 1 / 3 / auto / -1;
}

/* Reads from bottom to top. */
.axis.rows {
  grid-area: 3 / 1 / -1 / auto;
  writing-mode: vertical-rl;
  transform: rotate(180deg);
}

/* The pictures are twice the font size. */
.column-name,
.row-name {
  display: flex;
  position: relative;
  align-items: center;
  justify-content: center;
}

.column-name {
  grid-row: 2;
  font-size: min(1.15rem, var(--width) * 0.45);
}

.row-name {
  grid-column: 2;
  font-size: min(1.15rem, var(--height) * 0.47);
}

/* Appears next to the picture, on top of the squares. */
.name {
  position: absolute;
  z-index: 2;
  top: 50%;
  left: calc(50% + 1em + 0.4rem);
  padding: 0.3rem 0.75rem;
  border-radius: 0.4rem;
  background: var(--tooltip);
  font-size: 1.1rem;
  white-space: nowrap;
  visibility: hidden;
  transform: translateY(-50%);
  pointer-events: none;
}

.column-name .name {
  top: auto;
  bottom: calc(50% + 1em + 0.4rem);
  left: 50%;
  transform: translateX(-50%);
}

.column-name:hover .name,
.row-name:hover .name {
  visibility: visible;
}

.cell {
  display: grid;
  place-items: center;
  /* A margin instead of a gap in the grid, so that it shrinks along with the squares. */
  margin: min(0.1rem, var(--height) * 0.05);
  padding: 0;
  border: 0;
  border-radius: 0.25rem;
  background: var(--fill);
  color: var(--background);
  font-size: min(1.1rem, var(--height) * 0.8);
  font-weight: 700;
  line-height: 1;
}

.cell.level-1 {
  color: var(--text);
}

.cell.self {
  --fill: repeating-linear-gradient(-45deg, transparent 0 0.25rem, var(--sunken) 0.25rem 0.35rem);
}

button.cell {
  --fill-hover: var(--fill);

  transition: transform 0.17s ease;
}

button.cell:hover,
button.cell:focus-visible,
button.cell[aria-pressed='true'] {
  /* On top of everything around it. */
  position: relative;
  z-index: 1;
  outline: 0.15rem solid var(--accent-light);
  outline-offset: 0.1rem;
  /* A gap, because some squares have nearly the same color as the outline. */
  box-shadow: 0 0 0 0.1rem var(--surface);
}

button.cell[aria-pressed='true'] {
  transform: scale(1.12);
}

/* So that the keyboard's place is clear, also on the selected one. */
button.cell:focus-visible {
  outline-color: var(--text);
}

@media (prefers-reduced-motion: no-preference) {
  .picture,
  .cell {
    animation: var(--pop) calc(var(--order) * 0.8s) backwards;
  }
}

p {
  /* Keeps its place while it's empty. */
  height: 1.4rem;
  color: var(--muted);
}
</style>
