<script setup lang="ts">
/**
 * Once `shown` becomes true, the hour hand spins and then settles, timed by `--time`. That takes
 * `SPIN` times as long as that, after waiting for `DELAY` times.
 */
defineProps<{
  /** From 0 to 23. There's a hand for each, if it's a tie. */
  hours: number[]
  shown: boolean
}>()
</script>

<script lang="ts">
/** Together they take as long as the bars of the other slides, see `ANSWER` in the recap. */
const DELAY = 0.8
const SPIN = 3.2
</script>

<template>
  <!-- The result is also there as text. -->
  <svg
    class="clock"
    :class="{ shown }"
    viewBox="-100 -100 200 200"
    aria-hidden="true"
    :style="{ '--delay': DELAY, '--spin': SPIN }"
  >
    <circle class="face" r="96" />
    <line
      v-for="minute in 60"
      :key="minute"
      class="tick"
      :class="{ big: minute % 5 === 0 }"
      :y1="minute % 5 === 0 ? -84 : -87"
      y2="-90"
      :transform="`rotate(${minute * 6})`"
    />
    <text
      v-for="hour in 12"
      :key="hour"
      :class="{ top: hours.some((top) => top % 12 === hour % 12) }"
      :x="70 * Math.sin((hour * Math.PI) / 6)"
      :y="-70 * Math.cos((hour * Math.PI) / 6)"
    >
      {{ hour }}
    </text>
    <line class="hand minute" y1="10" y2="-58" style="--angle: 0deg; --turns: 5turn" />
    <line
      v-for="hour in hours"
      :key="hour"
      class="hand hour"
      y1="8"
      y2="-46"
      :style="{ '--angle': `${(hour % 12) * 30}deg`, '--turns': '3turn' }"
    />
    <circle class="pin" r="5" />
  </svg>
</template>

<style scoped>
.clock {
  width: 17rem;
  height: 17rem;
  visibility: hidden;
}

.clock.shown {
  visibility: visible;
}

.face {
  fill: var(--surface);
  stroke: var(--control-hover);
  stroke-width: 4;
}

.tick {
  stroke: var(--control-hover);
  stroke-width: 1;
}

.tick.big {
  stroke: var(--muted);
  stroke-width: 2.5;
}

text {
  fill: var(--muted);
  font-size: 16px;
  font-weight: 600;
  text-anchor: middle;
  dominant-baseline: central;
}

/* Only once the hand is there, or it would give away the result. */
.shown .top {
  animation: light-up var(--time, 0s) ease calc(var(--time, 0s) * (var(--delay) + var(--spin)))
    forwards;
}

@keyframes light-up {
  to {
    fill: var(--accent-light);
  }
}

.hand {
  stroke-linecap: round;
  transform: rotate(0deg);
}

.minute {
  stroke: var(--muted);
  stroke-width: 3;
}

.hour {
  stroke: var(--accent-light);
  stroke-width: 6;
}

.shown .hand {
  animation: spin calc(var(--time, 0s) * var(--spin)) calc(var(--time, 0s) * var(--delay)) forwards;
}

/* Slows down, goes a little too far, and then swings back. */
@keyframes spin {
  from {
    transform: rotate(0deg);
    animation-timing-function: cubic-bezier(0.3, 0.3, 0.3, 1);
  }

  82% {
    transform: rotate(calc(var(--turns) + var(--angle) + 9deg));
    animation-timing-function: ease-in-out;
  }

  92% {
    transform: rotate(calc(var(--turns) + var(--angle) - 3deg));
    animation-timing-function: ease-in-out;
  }

  to {
    transform: rotate(calc(var(--turns) + var(--angle)));
  }
}

.pin {
  fill: var(--text);
}
</style>
