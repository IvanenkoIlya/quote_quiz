<script setup lang="ts">
import { BASIC_COLORS } from '../lib/person-colors'

/**
 * Throws confetti from the middle of the element it's in, once. That element needs a position.
 * It starts after `--delay`, and is left out for people who prefer reduced motion.
 */
const COUNT = 90

const pieces = Array.from({ length: COUNT }, (_, i) => {
  // Mostly up, and wider than it's high.
  const angle = Math.PI * (1.05 + 0.9 * Math.random())
  const strength = 0.35 + 0.65 * Math.random()
  return {
    '--color': BASIC_COLORS[i % BASIC_COLORS.length],
    '--x': `${34 * strength * Math.cos(angle)}rem`,
    '--y': `${12.5 * strength * Math.sin(angle)}rem`,
    '--turn': `${(Math.random() - 0.5) * 1800}deg`,
    '--duration': `${1.8 + Math.random()}s`,
    '--ratio': 0.4 + 0.6 * Math.random(),
  }
})
</script>

<template>
  <span class="confetti" aria-hidden="true">
    <span v-for="(piece, i) in pieces" :key="i" class="piece" :style="piece" />
  </span>
</template>

<style scoped>
.confetti {
  position: absolute;
  top: 50%;
  left: 50%;
  pointer-events: none;
}

.piece {
  position: absolute;
  width: 0.8rem;
  height: calc(0.8rem * var(--ratio));
  border-radius: 0.1rem;
  background: var(--color);
  opacity: 0;
  animation: burst var(--duration) var(--delay, 0s);
}

@keyframes burst {
  from {
    opacity: 1;
    transform: none;
    animation-timing-function: cubic-bezier(0.1, 0.8, 0.4, 1);
  }

  35% {
    opacity: 1;
    transform: translate(var(--x), var(--y)) rotate(calc(var(--turn) / 2));
    animation-timing-function: cubic-bezier(0.5, 0, 0.9, 0.6);
  }

  75% {
    opacity: 1;
  }

  /* Falls down, still drifting a little to the side. */
  to {
    opacity: 0;
    transform: translate(calc(var(--x) * 1.15), calc(var(--y) + 22rem)) rotate(var(--turn));
  }
}

@media (prefers-reduced-motion: reduce) {
  .confetti {
    display: none;
  }
}
</style>
