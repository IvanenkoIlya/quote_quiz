<script setup lang="ts">
import { computed, onUnmounted, ref, useId } from 'vue'
import { plural, type Bar, type BarPart } from '../lib/recap'

/**
 * A bar for each hour, around the numbers of a clock: inside them for AM, and outside for PM. When
 * it appears, the bars grow one after another.
 */
const props = defineProps<{
  /** One for each hour, starting at midnight. */
  bars: Bar[]
  selected: string
  /** What the selected bar is made of, from its end back to the ring. */
  parts: BarPart[]
}>()
const emit = defineEmits<{ select: [period: string] }>()

/** Only at first, so that an hour that's chosen later doesn't grow again. */
const growing = ref(true)
const timer = setTimeout(() => (growing.value = false), 1100)
onUnmounted(() => clearTimeout(timer))

/** Everything is in the units of the picture, which has its middle at 0. */
const SIZE = 240
/** The ring with the numbers of the clock. The bars start at its edges. */
const RING = { inner: 54, outer: 70 }
/** The same for both halves of the day, so that they can be compared. */
const LONGEST = 34
/** Where the part that can be clicked ends, past the number above the longest bar. */
const EDGE = 118
/** Degrees from one hour to the next. */
const STEP = 30
/** Degrees between two bars. */
const GAP = 3

const clipId = useId()
const highest = computed(() => Math.max(1, ...props.bars.map((bar) => bar.count)))

function getPoint(angle: number, radius: number) {
  const radians = (angle * Math.PI) / 180
  return { x: radius * Math.sin(radians), y: -radius * Math.cos(radians) }
}

/** A piece of a ring, `width` degrees wide, with its middle at `angle`. */
function drawPiece(angle: number, width: number, from: number, to: number) {
  const point = (side: number, radius: number) => {
    const { x, y } = getPoint(angle + (side * width) / 2, radius)
    return `${x.toFixed(2)} ${y.toFixed(2)}`
  }
  return (
    `M${point(-1, from)} L${point(-1, to)} A${to} ${to} 0 0 1 ${point(1, to)} ` +
    `L${point(1, from)} A${from} ${from} 0 0 0 ${point(-1, from)}Z`
  )
}

const hours = computed(() =>
  props.bars.map((bar, i) => {
    const isMorning = i < 12
    const angle = (i % 12) * STEP
    const start = isMorning ? RING.inner : RING.outer
    const outward = isMorning ? -1 : 1
    const end = start + outward * (bar.count / highest.value) * LONGEST
    // Morning bars come out from under the ring. The others can just grow from the middle.
    const hidden = getPoint(angle, start - end)
    return {
      ...bar,
      isMorning,
      angle,
      start,
      end,
      path: drawPiece(angle, STEP - GAP, start, end),
      countAt: getPoint(angle, end + outward * 7),
      style: {
        '--order': (i % 12) / 12,
        '--from': isMorning ? `translate(${hidden.x}px, ${hidden.y}px)` : `scale(${start / end})`,
      },
    }
  }),
)
/** Keeps the bars on their own side of the ring while they grow. */
const clip = (hour: { isMorning: boolean }) =>
  `url(#${clipId}-${hour.isMorning ? 'inside' : 'outside'})`
const outside = (() => {
  const { outer: r } = RING
  const half = SIZE / 2
  return `M${-half} ${-half}h${SIZE}v${SIZE}h${-SIZE}Z M${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`
})()

const numbers = Array.from({ length: 12 }, (_, i) => ({
  number: i || 12,
  ...getPoint(i * STEP, (RING.inner + RING.outer) / 2),
}))

const selectedHour = computed(() => hours.value.find((hour) => hour.period === props.selected))
const pieces = computed(() => {
  const hour = selectedHour.value
  if (!hour) return []
  const total = props.parts.reduce((sum, part) => sum + part.count, 0)
  let to = hour.end
  return props.parts.map((part) => {
    const from = to - (part.count / total) * (hour.end - hour.start)
    const piece = {
      ...part,
      path: drawPiece(hour.angle, STEP - GAP, from, to),
      middle: getPoint(hour.angle, (from + to) / 2),
    }
    to = from
    return piece
  })
})
const pointed = ref<number>()
const pointedPiece = computed(() =>
  pointed.value === undefined ? undefined : pieces.value[pointed.value],
)

/** The buttons fill their hour on one side of the ring, and turn around the middle of the clock. */
function shapeButton({ isMorning, angle }: { isMorning: boolean; angle: number }) {
  const [from, to] = isMorning ? [0, RING.inner] : [RING.outer, EDGE]
  const width = 2 * to * Math.tan((STEP * Math.PI) / 360)
  const narrow = (from / to) * 50
  return {
    bottom: toPercent(from),
    width: `${(width / SIZE) * 100}%`,
    height: `${((to - from) / SIZE) * 100}%`,
    clipPath: `polygon(0 0, 100% 0, ${50 + narrow}% 100%, ${50 - narrow}% 100%)`,
    transformOrigin: `50% ${(to / (to - from)) * 100}%`,
    '--angle': `${angle}deg`,
  }
}
const toPercent = (position: number) => `${50 + (position / SIZE) * 100}%`
</script>

<template>
  <div class="clock" :class="{ growing }">
    <svg :viewBox="`${-SIZE / 2} ${-SIZE / 2} ${SIZE} ${SIZE}`" aria-hidden="true">
      <clipPath :id="`${clipId}-inside`"><circle :r="RING.inner" /></clipPath>
      <clipPath :id="`${clipId}-outside`"><path :d="outside" clip-rule="evenodd" /></clipPath>
      <g v-for="hour in hours" :key="hour.period" :clip-path="clip(hour)">
        <path class="bar" :d="hour.path" :style="hour.style" />
      </g>
    </svg>

    <!-- Below the parts of the selected bar, so that those can be pointed at. -->
    <button
      v-for="hour in hours.filter((hour) => hour.count)"
      :key="hour.period"
      type="button"
      class="pick"
      :style="{ ...shapeButton(hour), '--order': hour.style['--order'] }"
      :aria-label="`${hour.label}: ${plural(hour.count, 'quote')}`"
      :aria-pressed="hour.period === selected"
      @click="emit('select', hour.period)"
    />

    <svg
      class="top"
      :viewBox="`${-SIZE / 2} ${-SIZE / 2} ${SIZE} ${SIZE}`"
      aria-hidden="true"
      @mouseleave="pointed = undefined"
    >
      <Transition name="fade">
        <g v-if="selectedHour" :key="selected" :clip-path="clip(selectedHour)">
          <g class="bar" :style="selectedHour.style">
            <path
              v-for="(piece, i) in pieces"
              :key="piece.label"
              class="part"
              :d="piece.path"
              :fill="piece.color"
              @mouseenter="pointed = i"
              @mouseleave="pointed = undefined"
            />
          </g>
        </g>
      </Transition>
      <circle
        class="ring"
        :r="(RING.inner + RING.outer) / 2"
        :stroke-width="RING.outer - RING.inner"
      />
      <text v-for="{ number, x, y } in numbers" :key="number" class="label" :x="x" :y="y">
        {{ number }}
      </text>
      <text
        v-for="hour in hours"
        :key="hour.period"
        class="count"
        :x="hour.countAt.x"
        :y="hour.countAt.y"
        :style="hour.style"
      >
        {{ hour.count }}
      </text>
    </svg>

    <span
      v-if="pointedPiece"
      class="tooltip"
      :style="{ left: toPercent(pointedPiece.middle.x), top: toPercent(pointedPiece.middle.y) }"
    >
      {{ pointedPiece.label }}: {{ pointedPiece.count }}
    </span>
  </div>
</template>

<style scoped>
.clock {
  position: relative;
  aspect-ratio: 1;
}

svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.top {
  pointer-events: none;
}

.bar {
  fill: var(--control-hover);
}

.part {
  stroke: var(--background);
  stroke-width: 0.8;
  pointer-events: auto;
}

.part:hover {
  filter: brightness(1.15);
}

/* On top of the bars, because they grow from behind it. */
.ring {
  fill: none;
  stroke: var(--surface);
}

text {
  text-anchor: middle;
  dominant-baseline: central;
}

.label {
  fill: var(--muted);
  font-size: 9px;
}

.count {
  fill: var(--text);
  font-size: 8px;
  font-weight: 700;
}

.pick {
  --fill: transparent;
  --fill-hover: rgb(255 255 255 / 6%);

  position: absolute;
  left: 50%;
  padding: 0;
  border: 0;
  border-radius: 0;
  transform: translateX(-50%) rotate(var(--angle));
}

.pick[aria-pressed='true'] {
  --fill: rgb(148 156 247 / 25%);
  --fill-hover: rgb(148 156 247 / 25%);
}

/* An outline would be cut off by the shape. */
.pick:focus-visible {
  --fill: rgb(255 255 255 / 30%);

  outline: none;
}

.tooltip {
  position: absolute;
  z-index: 1;
  padding: 0.3rem 0.75rem;
  border-radius: 0.4rem;
  background: var(--tooltip);
  font-size: 1.1rem;
  white-space: nowrap;
  transform: translate(0.75rem, -50%);
  pointer-events: none;
}

@media (prefers-reduced-motion: no-preference) {
  .growing .bar {
    animation: grow 0.35s ease-out calc(var(--order) * 0.6s) backwards;
  }

  /* The selected one appears together with its bar. */
  .growing .pick {
    animation: appear 0.35s ease-out calc(var(--order) * 0.6s) backwards;
  }

  .growing .count {
    animation: appear 0.35s ease-out calc(var(--order) * 0.6s + 0.1s) backwards;
  }
}

/* Starts at the edge of the ring. */
@keyframes grow {
  from {
    transform: var(--from);
  }
}
</style>
