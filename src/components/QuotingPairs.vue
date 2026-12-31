<script setup lang="ts">
import { ref } from 'vue'
import type { RankingEntry } from '../lib/recap'
import QuotingGraph from './QuotingGraph.vue'
import QuotingGrid from './QuotingGrid.vue'
import TabBar from './TabBar.vue'

/** Two ways to look at who quoted whom. */
defineProps<{ entries: RankingEntry[]; selected: RankingEntry }>()
const emit = defineEmits<{ select: [entry: RankingEntry] }>()

const TABS = [
  { name: 'Table', component: QuotingGrid, hint: 'Pick a square to see the quotes' },
  {
    name: 'Graph',
    component: QuotingGraph,
    hint: 'Pick a line to see the quotes',
  },
]
const tab = ref(0)
</script>

<template>
  <div class="box">
    <div class="header">
      <TabBar v-model="tab" :names="TABS.map(({ name }) => name)" />
      <p>{{ TABS[tab]!.hint }}</p>
    </div>
    <Transition name="fade" mode="out-in">
      <!-- Remembers who was hidden in the graph. -->
      <KeepAlive>
        <component
          :is="TABS[tab]!.component"
          :key="tab"
          :entries="entries"
          :selected="selected"
          @select="emit('select', $event)"
        />
      </KeepAlive>
    </Transition>
  </div>
</template>

<style scoped>
.box {
  /* For the options of the graph, which go in the corner. */
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0.75rem;
  border-radius: 1rem;
  background: var(--surface);
}

@media (prefers-reduced-motion: no-preference) {
  .box {
    --reveal-time: 0.15s;
  }
}

.header {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  width: 100%;
}

p {
  color: var(--muted);
}
</style>
