<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { EntryDetails } from '../lib/details'
import type { RankingEntry } from '../lib/recap'
import type { Person } from '../types/quiz-export'
import PersonAvatar from './PersonAvatar.vue'
import QuoteList from './QuoteList.vue'
import RankingAvatar from './RankingAvatar.vue'

/**
 * Someone's quotes, below a profile like the ones in Discord. Anything in the slot goes between
 * them. For someone else, it stays where it is and only fades between what's in it.
 */
const props = defineProps<{
  entry: Pick<RankingEntry, 'person' | 'quoted' | 'headline'>
  details: EntryDetails
  /** Such as "8 quotes". */
  count: string
  /** By person id. */
  colors: Map<string, string>
  /** Whose colors to use, instead of those of the entry. */
  banner?: Person[]
  /** Words to make stand out in the quotes. */
  highlight?: string[]
  /** For other quotes of the same entry. */
  quotesKey?: string
  /** Leaves out the list of quotes. */
  hideQuotes?: boolean
}>()

const entryKey = computed(() => {
  const { person, quoted } = props.entry
  return JSON.stringify([person.id, quoted?.id])
})

/** From one person's color to the next, such as for a pair. */
const bannerFill = computed(() => {
  const { person, quoted } = props.entry
  const people = props.banner ?? [person, quoted ?? person]
  const colors = people.map(({ id }) => props.colors.get(id))
  // A gradient needs at least two.
  if (colors.length === 1) colors.push(colors[0])
  return `linear-gradient(to right in oklab, ${colors.join(', ')})`
})

/** The picture under the mouse, by index. */
const pointed = ref<number>()
watch(entryKey, () => (pointed.value = undefined))
/** The first one is for everyone together. */
const summaries = computed(() => [
  props.details.summary,
  ...props.details.others.map((other) => other.summary),
])
/** The same text stays, instead of fading to itself. */
const shownSummary = computed(() => {
  const index = pointed.value === undefined ? 0 : pointed.value + 1
  return summaries.value.indexOf(summaries.value[index]!)
})
</script>

<template>
  <div class="card">
    <div class="banner">
      <Transition name="cross">
        <div :key="bannerFill" class="layer" :style="{ background: bannerFill }" />
      </Transition>
    </div>
    <div class="picture">
      <Transition name="cross">
        <RankingAvatar
          :key="entryKey"
          class="layer"
          :person="entry.person"
          :quoted="entry.quoted"
        />
      </Transition>
    </div>
    <Transition name="fade" mode="out-in">
      <div :key="entryKey" class="text">
        <h2>{{ entry.headline }}</h2>
        <p>
          <strong class="count">{{ count }}</strong> • {{ details.share }}
        </p>
        <div v-if="details.summary" class="others">
          <span v-if="details.others.length" class="stack">
            <span
              v-for="({ person }, i) in details.others"
              :key="person.id"
              class="other"
              @mouseenter="pointed = i"
              @mouseleave="pointed = undefined"
            >
              <PersonAvatar :person="person" />
              <span class="tooltip">{{ person.name }}</span>
            </span>
          </span>
          <!-- All in the same place, so there's always room for the longest and nothing moves. -->
          <span class="summaries">
            <span
              v-for="(summary, i) in summaries"
              :key="i"
              class="summary"
              :class="{ shown: i === shownSummary }"
              >{{ summary }}</span
            >
          </span>
        </div>

        <slot />
      </div>
    </Transition>

    <QuoteList
      v-if="!hideQuotes"
      :quotes="details.quotes"
      :highlight="highlight"
      :list-key="`${entryKey} ${quotesKey}`"
    />
  </div>
</template>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 0 1rem 1rem;
}

/* The old one and the new one are in the same place while they fade. */
.banner,
.picture {
  display: grid;
}

.layer {
  grid-area: 1 / 1;
}

.cross-enter-active,
.cross-leave-active {
  transition: opacity calc(var(--reveal-time) * 2.5) ease;
}

/* Stays until the new one mostly covers it, or the background would shine through. */
.cross-leave-active {
  transition-delay: calc(var(--reveal-time) * 1.5);
}

.cross-enter-from,
.cross-leave-to {
  opacity: 0;
}

.banner {
  flex: none;
  height: 4rem;
  margin: 0 -1rem;
  /* The same as the box around the card. */
  border-radius: 1rem 1rem 0 0;
  overflow: hidden;
  /* A bit darker, because some colors are very bright on such a large area. */
  filter: brightness(0.8);
}

/* Halfway over the banner, with a gap around it. */
.picture {
  /* On top of the banner. */
  position: relative;
  align-self: flex-start;
  margin: -2.5rem 0 0.5rem 0.25rem;
  border-radius: 50%;
  box-shadow: 0 0 0 0.35rem var(--surface);
  /* The avatar is twice this. */
  font-size: 2.25rem;
}

/* Doesn't shrink, because the list below it can scroll. */
.text {
  flex: none;
}

/* Long names may not push the quotes off the card. */
h2 {
  display: -webkit-box;
  flex: none;
  overflow: hidden;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.count {
  color: var(--accent-light);
}

.others {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-top: 0.4rem;
}

.stack {
  display: flex;
  flex: none;
}

.other {
  position: relative;
  display: flex;
  border-radius: 50%;
  box-shadow: 0 0 0 0.15rem var(--surface);
  /* The avatar is twice this. */
  font-size: 0.8rem;
}

.other + .other {
  margin-left: -0.5rem;
}

.other:hover {
  z-index: 1;
}

.tooltip {
  position: absolute;
  bottom: calc(100% + 0.4rem);
  left: 50%;
  padding: 0.3rem 0.75rem;
  border-radius: 0.4rem;
  background: var(--tooltip);
  font-size: 1.1rem;
  white-space: nowrap;
  visibility: hidden;
  transform: translateX(-50%);
  pointer-events: none;
}

.other:hover .tooltip {
  visibility: visible;
}

.summaries {
  display: grid;
  align-items: center;
  min-width: 0;
  color: var(--muted);
}

.summary {
  grid-area: 1 / 1;
  overflow-wrap: anywhere;
  visibility: hidden;
  opacity: 0;
  transition: var(--reveal-time) ease;
  transition-property: visibility, opacity;
}

/* Once the other one is gone. */
.summary.shown {
  visibility: visible;
  opacity: 1;
  transition-delay: var(--reveal-time);
}
</style>
