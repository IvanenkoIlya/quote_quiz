<script setup lang="ts">
import { computed, ref } from 'vue'
import { vFocus } from '../lib/focus'
import { createRecap, TIMES_TITLE, type BalanceEntry, type DetailedSlide } from '../lib/recap'
import { store } from '../store'
import type { QuizExport } from '../types/quiz-export'
import ActivityDetails from './ActivityDetails.vue'
import BalanceChart from './BalanceChart.vue'
import RankingDetails from './RankingDetails.vue'
import StreakDetails from './StreakDetails.vue'
import TabBar from './TabBar.vue'
import WordDetails from './WordDetails.vue'

const props = defineProps<{ slide: DetailedSlide; quizExport: QuizExport }>()

/** All of the stats about time share this page, whichever one was opened. */
const times = computed(() =>
  props.slide.kind === 'stat'
    ? createRecap(props.quizExport).filter((slide) => slide.kind === 'stat')
    : [],
)
/** The two rankings that this compares have it as a second tab. */
const balance = computed(() =>
  props.slide.kind === 'ranking' && ['added', 'quoted'].includes(props.slide.topic)
    ? createRecap(props.quizExport).find((slide) => slide.kind === 'balance')
    : undefined,
)
/** Who was quoted the most is about what they said, so there the talkers come first. */
const saidFirst = computed(() => props.slide.kind === 'ranking' && props.slide.topic === 'quoted')
const balanceEntries = computed(() => {
  const all = balance.value?.all ?? []
  if (!saidFirst.value) return all
  // Not just reversed, so that whoever has more quotes still goes first in a tie.
  const share = ({ added, said }: BalanceEntry) => said / (added + said)
  return [...all].sort((a, b) => share(b) - share(a))
})
const tabs = computed(() =>
  balance.value ? ['Ranking', balance.value.title] : times.value.map((time) => time.tab),
)
const tab = ref(
  Math.max(
    0,
    times.value.findIndex(({ title }) => title === props.slide.title),
  ),
)

/** The others need the room, or have tabs there. */
const hasTeaser = computed(
  () => props.slide.kind === 'ranking' && props.slide.topic !== 'pairs' && !balance.value,
)
</script>

<template>
  <header>
    <h1>{{ slide.kind === 'stat' ? TIMES_TITLE : slide.title }}</h1>
    <p v-if="hasTeaser" class="note">{{ slide.teaser }}</p>
    <TabBar v-if="tabs.length > 1" v-model="tab" class="tabs" :names="tabs" />
  </header>

  <!-- Not replaced for another tab, because it only changes what's different. -->
  <ActivityDetails v-if="slide.kind === 'stat'" :slide="times[tab]!" />
  <StreakDetails v-else-if="slide.kind === 'facts'" :quiz-export="quizExport" />
  <WordDetails v-else-if="slide.kind === 'words'" :slide="slide" :quiz-export="quizExport" />
  <div v-else class="ranking">
    <Transition name="fade" mode="out-in">
      <!-- Remembers who was chosen in the ranking. -->
      <KeepAlive>
        <div v-if="balance && tab === 1" class="balance-box">
          <div class="balance-list" data-scroll-box>
            <BalanceChart :entries="balanceEntries" :said-first="saidFirst" shown counts />
          </div>
        </div>
        <RankingDetails v-else :slide="slide" :quiz-export="quizExport" />
      </KeepAlive>
    </Transition>
  </div>

  <button v-focus type="button" class="primary" @click="store.screen = 'quote-summary'">
    Back to recap
  </button>
</template>

<style scoped>
.note {
  margin-top: 0.5rem;
  font-size: 1.5rem;
}

.tabs {
  --tab-fill: var(--surface);

  justify-content: center;
  margin-top: 1rem;
}

.ranking {
  display: flex;
  justify-content: center;
  width: 100%;
}

@media (prefers-reduced-motion: no-preference) {
  .ranking {
    --reveal-time: 0.15s;
  }
}

/* As big as the ranking, so that nothing moves. */
.balance-box {
  width: 100%;
  max-width: 76rem;
  height: 27rem;
  padding: 0.75rem;
  border-radius: 1rem;
  background: var(--surface);
}

/* Separate from the box around it, so that the scroll bar stays clear of the rounded corners. */
.balance-list {
  display: grid;
  align-content: start;
  justify-items: center;
  height: 100%;
  padding: 0 0.5rem;
  overflow-y: auto;
  scrollbar-color: var(--muted) transparent;
}
</style>
