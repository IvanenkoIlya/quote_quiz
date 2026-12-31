<script setup lang="ts">
import type { Person } from '../types/quiz-export'
import PersonAvatar from './PersonAvatar.vue'

/** A button to include someone or leave them out. Its size follows its font size. */
defineProps<{ person: Person; pressed: boolean }>()
</script>

<template>
  <button type="button" class="pill" :aria-pressed="pressed">
    <PersonAvatar :person="person" />
    <span class="name">{{ person.name }}</span>
  </button>
</template>

<style scoped>
.pill {
  display: flex;
  flex: none;
  align-items: center;
  gap: 0.8em;
  padding: 0.32em 1.2em 0.32em 0.4em;
  border-radius: 3rem;
  text-align: left;
}

.pill,
.pill > * {
  transition: 0.2s ease;
  transition-property: border-color, background-color, opacity;
}

/* On top of the border, because a scrolling list would cut off an outline around it. */
.pill:focus-visible {
  outline-offset: -0.25rem;
}

.pill[aria-pressed='true'] {
  --fill: var(--raised);
  --fill-hover: var(--control);
  border-color: var(--accent-light);
}

/* Darkens the contents instead of the whole pill, so the keyboard outline stays bright. */
.pill[aria-pressed='false'] {
  --fill-hover: var(--sunken);
  /* Slightly darker than the box. */
  --fill: color-mix(in srgb, var(--surface), var(--sunken) 40%);
}

.pill[aria-pressed='false'] > * {
  opacity: 0.25;
}

.name {
  flex: 1;
  overflow-wrap: anywhere;
}
</style>
