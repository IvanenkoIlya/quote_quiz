<script setup lang="ts">
import type { Person } from '../types/quiz-export'
import PersonAvatar from './PersonAvatar.vue'

/** The quoted person is only there for pairs, as a small picture in the corner. */
defineProps<{ person: Person; quoted?: Person }>()
</script>

<template>
  <span class="ranking-avatar">
    <PersonAvatar :person="person" />
    <PersonAvatar v-if="quoted" class="quoted" :person="quoted" />
  </span>
</template>

<style scoped>
.ranking-avatar {
  position: relative;
  display: flex;
  flex: none;
}

.quoted {
  position: absolute;
  right: -0.4em;
  bottom: -0.2em;
  /* The size of the picture, compared to the big one. */
  font-size: 0.55em;
  box-shadow: 0 0 0 0.15em var(--surface);
}
</style>
