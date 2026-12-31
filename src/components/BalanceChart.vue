<script setup lang="ts">
import { computed } from 'vue'
import type { BalanceEntry } from '../lib/recap'
import PersonAvatar from './PersonAvatar.vue'

/**
 * The rows appear one by one once `shown` becomes true, timed by `--time`. With `counts`, the bars
 * also fill up one after another.
 */
const props = defineProps<{
  entries: BalanceEntry[]
  shown: boolean
  /** Also shows the number of quotes. */
  counts?: boolean
  /** Puts what they said on the left, which is also the side that the bars are for. */
  saidFirst?: boolean
}>()

const rows = computed(() =>
  props.entries.map(({ person, listening, added, said }) => {
    const sides = [
      { share: listening, count: added },
      { share: 100 - listening, count: said },
    ] as const
    const [left, right] = props.saidFirst ? [sides[1], sides[0]] : sides
    return { person, left, right }
  }),
)
</script>

<template>
  <div class="balance" :class="{ shown, counts }">
    <p class="balance-row balance-title">
      <span>{{ saidFirst ? 'Said' : 'Added' }}</span>
      <span>{{ saidFirst ? 'Added' : 'Said' }}</span>
    </p>
    <div
      v-for="({ person, left, right }, i) in rows"
      :key="person.id"
      class="balance-row hideable"
      :class="{ shown }"
      :style="{ '--wait': 0.6 + i * 0.4, '--order': i }"
    >
      <PersonAvatar :person="person" />
      <span class="balance-name">{{ person.name }}</span>
      <span v-if="counts" class="count">{{ left.count }}</span>
      <span class="percentage">{{ left.share }}%</span>
      <span class="balance-bar"><span :style="{ width: `${left.share}%` }" /></span>
      <span class="percentage">{{ right.share }}%</span>
      <span v-if="counts" class="count">{{ right.count }}</span>
    </div>
  </div>
</template>

<style scoped>
.balance {
  display: grid;
  gap: 0.75rem;
  width: min(100%, 60rem);
}

/* Fills the box it's in, instead of being centered on a slide. */
.balance.counts {
  width: 100%;
}

.balance-row {
  display: flex;
  align-items: center;
  gap: 1rem;
  font-size: 1.35rem;
}

/* Above the ends of the bars, past the picture and the name. */
.balance-title {
  justify-content: space-between;
  padding-left: 14.7rem;
  color: var(--muted);
  visibility: hidden;
}

.balance.shown .balance-title {
  visibility: visible;
}

.balance-name {
  width: 10rem;
  overflow: hidden;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.percentage {
  width: 4ch;
  text-align: center;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}

.balance-bar {
  flex: 1;
  height: 1.5rem;
  overflow: hidden;
  border-radius: 0.25rem;
  background: var(--control-hover);
}

.balance-bar span {
  display: block;
  height: 100%;
  background: var(--accent-light);
}

.counts .percentage {
  color: var(--muted);
  font-size: 1.1rem;
  font-weight: 400;
}

.count {
  width: 3.5ch;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}

@media (prefers-reduced-motion: no-preference) {
  .counts .balance-bar span {
    animation: fill-bar 0.5s ease-out calc(var(--order) * 0.06s) backwards;
  }
}
</style>
