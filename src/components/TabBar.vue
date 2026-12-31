<script setup lang="ts">
defineProps<{ names: string[] }>()
/** The index of the chosen one. */
const tab = defineModel<number>({ required: true })
</script>

<template>
  <div class="tabs" role="tablist">
    <button
      v-for="(name, i) in names"
      :key="name"
      type="button"
      role="tab"
      :aria-selected="i === tab"
      @click="tab = i"
    >
      {{ name }}
    </button>
  </div>
</template>

<style scoped>
.tabs {
  display: flex;
  gap: 0.5rem;
}

button {
  padding: 0.3rem 1.25rem;
  font-size: 1.1rem;
}

button[aria-selected='true'] {
  --fill: var(--raised);
  border-color: var(--accent-light);
}

button[aria-selected='false'] {
  --fill: var(--tab-fill, var(--background));
  --fill-hover: var(--raised);
  color: var(--muted);
}
</style>
