<script setup lang="ts">
import { computed, onActivated, ref, watch } from 'vue'
import { cutPie, getSizes } from '../lib/pie'
import type { RankingEntry } from '../lib/recap'

/**
 * A slice for everyone, except that the smallest ones share one. For the mouse only, so there has
 * to be a list to choose from as well. When it appears, the slices pop in from big to small.
 */
const props = defineProps<{
  entries: RankingEntry[]
  /** By person id. */
  colors: Map<string, string>
  selected: number
  /** What the tooltip says, such as "8 quotes". */
  describe: (count: number) => string
  /** The index of the first person in the slice for others. */
  othersStart: number
}>()
const emit = defineEmits<{ select: [index: number] }>()
/** The slice or row under the mouse, by place in the list. */
const pointed = defineModel<number>('pointed')

/** In rem, like everything else here. */
const RADIUS = 10.7
/** How much bigger the selected slice is. */
const BULGE = 1.06
/** With room for the selected slice and its outline. */
const SIZE = 2 * (RADIUS * BULGE + 0.2)

/** While the slices pop in. */
const appearing = ref(true)
/** Only a slice that's chosen later has an outline that grows by itself. */
const moved = ref(false)
// Also when coming back from another tab.
onActivated(() => {
  appearing.value = true
  moved.value = false
})

const slices = computed(() => {
  const others = props.entries.slice(props.othersStart)
  const parts = props.entries.slice(0, props.othersStart).map(({ person, count }) => ({
    id: person.id,
    label: person.name,
    count,
    color: props.colors.get(person.id) ?? '',
  }))
  if (others.length) {
    parts.push({
      id: 'others',
      label: `${others.length} others`,
      count: others.reduce((sum, entry) => sum + entry.count, 0),
      color: 'var(--control-hover)',
    })
  }
  const counts = props.entries.map((entry) => entry.count)
  const total = counts.reduce((sum, count) => sum + count, 0)
  const pie = cutPie(getSizes(counts, props.othersStart), RADIUS)
  return parts.map((part, i) => {
    const { path, direction } = pie[i]!
    /** The middle of the only slice is the middle of the pie. */
    const distance = parts.length === 1 ? 0 : RADIUS * 0.78
    return {
      ...part,
      path,
      /** Of the total, which may be more than what the slice for others fills. */
      share: part.count / total,
      /** For the tooltip, in rem from the top left. */
      place: {
        left: `${SIZE / 2 + direction.x * distance}rem`,
        top: `${SIZE / 2 + direction.y * distance}rem`,
      },
    }
  })
})
/** Smaller for many people, or there would be little left of the small slices. */
const gap = computed(() => (slices.value.length > 12 ? 0.08 : 0.12))
/** The slice of the person at this place in the list. */
function getSliceIndex(index: number) {
  return Math.min(index, props.othersStart)
}

const selectedSlice = computed(() => getSliceIndex(props.selected))
// Choosing one skips the rest of the animation.
watch(selectedSlice, () => {
  appearing.value = false
  moved.value = true
})
const pointedIndex = computed(() =>
  pointed.value === undefined ? undefined : getSliceIndex(pointed.value),
)
const pointedSlice = computed(() => slices.value[pointedIndex.value ?? -1])

/** In seconds. Many slices follow each other faster, so that it never takes long. */
function getDelay(index: number) {
  return `${index * Math.min(0.1, 0.8 / slices.value.length)}s`
}

/** The share of the total, without calling a small one nothing. */
function describeShare(share: number) {
  return share < 0.01 ? 'less than 1%' : `${Math.round(share * 100)}%`
}
</script>

<template>
  <div
    class="pie"
    :class="{ appearing }"
    :style="{ width: `${SIZE}rem`, height: `${SIZE}rem` }"
    aria-hidden="true"
  >
    <svg :viewBox="`${-SIZE / 2} ${-SIZE / 2} ${SIZE} ${SIZE}`">
      <path
        v-for="({ id, path, color }, i) in slices"
        :key="id"
        class="slice"
        :class="{ pointed: i === pointedIndex, selected: i === selectedSlice }"
        :d="path"
        :style="{ fill: color, '--delay': getDelay(i) }"
        @animationend="appearing = i < slices.length - 1"
        @mouseenter="pointed = i"
        @mouseleave="pointed = undefined"
        @click="emit('select', i)"
      />
      <!-- On top, or the slices beside it would cover half of the line. -->
      <path
        :key="selectedSlice"
        class="outline"
        :class="{ moved }"
        :d="slices[selectedSlice]!.path"
        :style="{ '--delay': getDelay(selectedSlice) }"
      />
    </svg>
    <span v-if="pointedSlice" class="tooltip" :style="pointedSlice.place">
      {{ pointedSlice.label }}: {{ describe(pointedSlice.count) }} ({{
        describeShare(pointedSlice.share)
      }})
    </span>
  </div>
</template>

<style scoped>
.pie {
  position: relative;
  flex: none;
}

svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.slice {
  /* A gap between the slices. */
  stroke: var(--surface);
  stroke-width: v-bind(gap);
  stroke-linejoin: round;
  cursor: pointer;
  /* Darker than the selected one. */
  filter: brightness(0.6);
  transition: 0.2s ease;
  transition-property: filter, transform;
}

/* Grows from the center of the pie, so it stays attached. */
.slice.selected {
  filter: none;
  transform: scale(v-bind(BULGE));
}

.slice.pointed {
  filter: brightness(0.85);
}

.slice.selected.pointed {
  filter: brightness(1.12);
}

.outline {
  fill: none;
  /* The same as around the selected row in the list. */
  stroke: var(--accent-light);
  stroke-width: 0.15;
  stroke-linejoin: round;
  transform: scale(v-bind(BULGE));
  pointer-events: none;
}

/* Along with the slice. */
.outline.moved {
  animation: grow 0.2s ease;
}

@media (prefers-reduced-motion: no-preference) {
  .appearing .slice,
  .appearing .outline {
    /* From the middle of the pie. */
    animation: var(--pop) var(--delay) backwards;
  }
}

@keyframes grow {
  from {
    transform: none;
  }
}

.tooltip {
  position: absolute;
  z-index: 1;
  padding: 0.3rem 0.75rem;
  border-radius: 0.4rem;
  background: var(--tooltip);
  font-size: 1.1rem;
  white-space: nowrap;
  transform: translate(-50%, calc(-100% - 1rem));
  pointer-events: none;
}
</style>
