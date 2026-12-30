<script setup lang="ts" generic="T extends string | boolean">
import { useId } from 'vue'

defineProps<{ label: string; options: { value: T; label: string; description: string }[] }>()
const model = defineModel<T>({ required: true })
const id = useId()
</script>

<template>
  <div class="picker" role="group" :aria-label="label">
    <span aria-hidden="true">{{ label }}</span>
    <div v-for="option in options" :key="String(option.value)">
      <button
        type="button"
        :aria-describedby="`${id}-${option.value}`"
        :aria-pressed="model === option.value"
        @click="model = option.value"
      >
        {{ option.label }}
      </button>
      <span :id="`${id}-${option.value}`" class="tooltip" role="tooltip">{{
        option.description
      }}</span>
    </div>
  </div>
</template>

<style scoped>
.picker {
  position: relative;
  display: grid;
  grid-template-columns: 5rem 1fr 1fr;
  align-items: center;
  gap: 0.75rem;
  font-size: 1.25rem;
  text-align: left;
}

button {
  position: relative;
  width: 100%;
  padding: 0.5rem 1rem;
  --fill: var(--surface);
  --fill-hover: var(--raised);
  color: var(--muted);
  transition: 0.2s ease;
  transition-property: border-color, background-color, color;
}

button[aria-pressed='true'] {
  --fill: var(--raised);
  border-color: var(--accent-light);
  color: var(--text);
}

/* As wide as the whole row, so that it stays short and covers little of what's above. */
.tooltip {
  position: absolute;
  bottom: calc(100% + 0.8rem);
  left: 0;
  z-index: 1;
  width: 100%;
  padding: 0.6rem 1rem;
  border-radius: 0.5rem;
  background: var(--tooltip);
  color: var(--text);
  font-size: 1.1rem;
  line-height: 1.3;
  text-align: center;
}

/* The arrow from the tooltip. It belongs to the button, to point at its centre. */
button::after {
  content: '';
  position: absolute;
  bottom: calc(100% + 0.3rem);
  left: 50%;
  z-index: 1;
  width: 1.4rem;
  /* Reaches slightly into the tooltip, so that there's no gap. */
  height: 0.7rem;
  background: var(--tooltip);
  clip-path: polygon(0 0, 100% 0, 50% 100%);
  transform: translateX(-50%);
}

.tooltip,
button::after {
  /* Never in the way of the buttons under them. */
  pointer-events: none;
  visibility: hidden;
  opacity: 0;
  transition: 0.15s ease;
  transition-property: opacity, visibility;
}

/* Waits a moment, so that they don't flash while the mouse or keyboard passes by. */
button:is(:hover, :focus-visible) + .tooltip,
button:is(:hover, :focus-visible)::after {
  visibility: visible;
  opacity: 1;
  transition-delay: 0.4s;
}

/* Only one at a time, when the mouse is on one option and the keyboard on the other. */
.picker:has(button:hover) button:not(:hover) + .tooltip,
.picker:has(button:hover) button:not(:hover)::after {
  visibility: hidden;
  opacity: 0;
}
</style>
