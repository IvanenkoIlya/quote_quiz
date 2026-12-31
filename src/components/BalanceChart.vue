<script setup lang="ts">
import { computed } from 'vue'
import type { BalanceEntry } from '../lib/recap'
import PersonAvatar from './PersonAvatar.vue'

/** How much of what people did was adding quotes, and how much was being quoted. */
const props = defineProps<{
  entries: BalanceEntry[]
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
  <div class="balance">
    <p class="balance-row balance-title">
      <span>{{ saidFirst ? 'Said' : 'Added' }}</span>
      <span>{{ saidFirst ? 'Added' : 'Said' }}</span>
    </p>
    <div
      v-for="({ person, left, right }, i) in rows"
      :key="person.id"
      class="balance-row"
      :style="{ '--order': i }"
    >
      <PersonAvatar :person="person" />
      <span class="balance-name">{{ person.name }}</span>
      <span class="count">{{ left.count }}</span>
      <span class="percentage">{{ left.share }}%</span>
      <span class="balance-bar"><span :style="{ width: `${left.share}%` }" /></span>
      <span class="percentage">{{ right.share }}%</span>
      <span class="count">{{ right.count }}</span>
    </div>
  </div>
</template>

<style scoped>
.balance {
  display: grid;
  gap: 0.75rem;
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
  color: var(--muted);
  font-size: 1.1rem;
  text-align: center;
  font-variant-numeric: tabular-nums;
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

.count {
  width: 3.5ch;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}

@media (prefers-reduced-motion: no-preference) {
  .balance-bar span {
    animation: fill-bar 0.5s ease-out calc(var(--order) * 0.06s) backwards;
  }
}
</style>
