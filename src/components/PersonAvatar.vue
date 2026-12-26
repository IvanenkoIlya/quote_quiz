<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Person } from '../types/quiz-export'

const props = defineProps<{
  /** `null` hides who it is. */
  person: Person | null
}>()

/** The URL that didn't load, e.g. because they changed their picture since the export. */
const failedUrl = ref<string | null>(null)

const initials = computed(() => {
  if (!props.person) return '?'
  return props.person.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => [...word][0] ?? '')
    .join('')
    .toUpperCase()
})
</script>

<template>
  <span class="avatar" aria-hidden="true">
    <!-- Decorative: the name is shown nearby, unless it's hidden. -->
    <img
      v-if="person?.avatar_url && person.avatar_url !== failedUrl"
      :src="person.avatar_url"
      alt=""
      @error="failedUrl = person.avatar_url"
    />
    <template v-else>{{ initials }}</template>
  </span>
</template>

<style scoped>
.avatar {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 2em;
  height: 2em;
  overflow: hidden;
  border-radius: 50%;
  background: var(--muted);
  color: var(--background);
  font-weight: 700;
}

img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
