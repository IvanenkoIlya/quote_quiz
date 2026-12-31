<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef, watch } from 'vue'
import { plural, type Bar, type BarPart } from '../lib/recap'

/**
 * The bars grow once `shown` becomes true, timed by `--time`. Without `counts`, only the top bar
 * has its count above it, and the others only show theirs while the mouse is on the chart.
 * With `selected`, the bars can be clicked. They then also grow when they appear or are replaced.
 */
const props = defineProps<{
  bars: Bar[]
  shown: boolean
  counts?: boolean
  /** The period of a bar, or of something else if no bar is selected. */
  selected?: string
  /** What the selected bar is made of, from top to bottom. Not split up if this is empty. */
  parts?: BarPart[]
}>()
const emit = defineEmits<{ select: [period: string] }>()

/** What's on screen. When the bars are replaced, this follows once the old ones have faded out. */
const view = shallowRef({ ...props })
const leaving = ref(false)
const entering = ref(props.selected !== undefined)

/** In milliseconds. */
const FADE = 150
/** Growing takes this long for each bar, and the last one starts this much later than the first. */
const GROW = 300
const SPREAD = 400
const times = { fade: `${FADE}ms`, grow: `${GROW}ms`, spread: `${SPREAD}ms` }

let timer: ReturnType<typeof setTimeout> | undefined

/** Without the class, a bar that's chosen later doesn't grow again. */
function stopEntering() {
  timer = setTimeout(() => (entering.value = false), GROW + SPREAD)
}
if (entering.value) stopEntering()

watch(
  () => ({ ...props }),
  (latest) => {
    // The change that's already under way will pick up the latest ones.
    if (leaving.value) return
    const isReplaced = latest.bars !== view.value.bars
    if (!isReplaced || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      view.value = latest
      return
    }
    leaving.value = true
    clearTimeout(timer)
    timer = setTimeout(() => {
      view.value = { ...props }
      leaving.value = false
      entering.value = true
      stopEntering()
    }, FADE)
  },
)
onUnmounted(() => clearTimeout(timer))

const highest = computed(() => Math.max(1, ...view.value.bars.map((bar) => bar.count)))

function isSplit(bar: Bar) {
  return bar.period === view.value.selected && !!view.value.parts?.length
}
</script>

<template>
  <div class="chart" :class="{ shown, counts, dense: view.bars.length > 12, leaving, entering }">
    <div
      v-for="(bar, i) in view.bars"
      :key="bar.period"
      class="column"
      :class="{ top: bar.isTop, split: isSplit(bar) }"
      :style="{ '--wait': (i / view.bars.length) * 2.6 }"
    >
      <div class="track">
        <div class="bar" :style="{ height: `${(bar.count / highest) * 100}%` }">
          <span class="bar-count">{{ bar.count }}</span>
          <div class="fill" />
          <Transition name="fade">
            <div v-if="isSplit(bar)" class="parts" :style="{ '--parts': view.parts?.length }">
              <div
                v-for="part in view.parts"
                :key="part.label"
                class="part"
                :style="{ flexGrow: part.count, background: part.color }"
              >
                <span class="tooltip">{{ part.label }}: {{ part.count }}</span>
              </div>
            </div>
          </Transition>
        </div>
      </div>
      <span class="label"
        ><span>{{ bar.label }}</span></span
      >
      <button
        v-if="selected !== undefined && bar.count"
        type="button"
        class="pick"
        :aria-label="`${bar.label}: ${plural(bar.count, 'quote')}`"
        :aria-pressed="bar.period === view.selected"
        @click="emit('select', bar.period)"
      />
    </div>
  </div>
</template>

<style scoped>
.chart {
  /* When the last bar has nearly finished growing. */
  --grown: calc(var(--time, 0s) * 3.6);

  display: flex;
  width: 100%;
  max-width: 48rem;
  visibility: hidden;
}

.chart.shown {
  visibility: visible;
}

/* Lies over the whole column, so that short bars are easy to click too. */
.pick {
  --fill: transparent;
  --fill-hover: rgb(255 255 255 / 6%);

  position: absolute;
  inset: 0;
  padding: 0;
}

.pick[aria-pressed='true'] {
  --fill: rgb(255 255 255 / 6%);
  border-color: var(--accent-light);
}

.column {
  position: relative;
  flex: 1;
  min-width: 0;
}

.track {
  display: flex;
  align-items: flex-end;
  height: var(--chart-height, 13rem);
  /* Room for the count above, and a gap between the bars. */
  padding: 2.25rem 0.375rem 0;
  border-bottom: 0.1rem solid var(--control);
}

.bar {
  position: relative;
  width: 100%;
}

.fill {
  height: 100%;
  border-radius: 0.25rem 0.25rem 0 0;
  background: var(--control-hover);
  transform: scaleY(0);
  transform-origin: bottom;
}

/* On top of the button for the column, which has nothing left to do once the bar is split. */
.column.split {
  z-index: 1;
}

.split .pick {
  pointer-events: none;
}

.parts {
  display: flex;
  position: absolute;
  inset: 0;
  flex-direction: column;
  /* Together at most a third of the bar, or they would take over in a short bar with many people. */
  gap: min(0.15rem, 100% / 3 / var(--parts));
  background: var(--background);
}

.part {
  position: relative;
  flex: 1 1 0;
  min-height: 0;
}

.part:first-child {
  border-radius: 0.25rem 0.25rem 0 0;
}

.part:hover {
  filter: brightness(1.15);
}

.tooltip {
  position: absolute;
  z-index: 1;
  top: 50%;
  left: calc(100% + 0.5rem);
  padding: 0.3rem 0.75rem;
  border-radius: 0.4rem;
  background: var(--tooltip);
  font-size: 1.1rem;
  white-space: nowrap;
  visibility: hidden;
  transform: translateY(-50%);
  pointer-events: none;
}

.part:hover .tooltip {
  visibility: visible;
}

.shown .fill {
  transform: none;
  transition:
    transform var(--time, 0s) ease-out calc(var(--time, 0s) * var(--wait)),
    background-color var(--time, 0s) ease var(--grown);
}

.shown .top .fill {
  background: var(--accent-light);
}

.bar-count {
  position: absolute;
  bottom: 100%;
  left: 0;
  width: 100%;
  font-size: 1.5rem;
  font-weight: 700;
  visibility: hidden;
  opacity: 0;
}

/* Stays hidden while the bars grow, or the mouse would give away the result. */
.shown .bar-count {
  visibility: visible;
  transition:
    visibility 0s var(--grown),
    opacity 0.17s ease;
}

.shown .top .bar-count {
  opacity: 1;
  transition:
    visibility 0s var(--grown),
    opacity var(--time, 0s) ease var(--grown);
}

.counts .bar-count,
.chart:hover .bar-count {
  opacity: 1;
}

.dense .track {
  padding-inline: 0.2rem;
}

.dense .bar-count {
  font-size: 1.1rem;
}

/* Wide ones stick out on both sides. */
.label {
  display: flex;
  justify-content: center;
  color: var(--muted);
  white-space: nowrap;
}

.dense .label {
  font-size: 0.85rem;
}

.shown .top .label {
  color: var(--text);
  font-weight: 700;
  transition: color var(--time, 0s) ease var(--grown);
}

/* Everything but the line below the bars. */
.bar,
.label,
.pick {
  transition: v-bind('times.fade') ease;
  transition-property: opacity, background-color, border-color;
}

.leaving .bar,
.leaving .label,
.leaving .pick {
  opacity: 0;
}

@media (prefers-reduced-motion: no-preference) {
  .entering .fill,
  .entering .parts {
    transform-origin: bottom;
    animation: grow v-bind('times.grow') ease-out calc(v-bind('times.spread') * var(--wait) / 2.6)
      backwards;
  }

  .entering .bar-count,
  .entering .label > span,
  .entering .pick {
    animation: appear v-bind('times.grow') ease-out calc(v-bind('times.spread') * var(--wait) / 2.6)
      backwards;
  }
}

@keyframes grow {
  from {
    transform: scaleY(0);
  }
}
</style>
