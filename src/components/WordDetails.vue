<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { findMost, listQuotes, percentage, type EntryDetails } from '../lib/details'
import { pickPersonColors } from '../lib/person-colors'
import { quotedPeople } from '../lib/quiz'
import { plural, type WordsSlide } from '../lib/recap'
import { findFavorites } from '../lib/words'
import { store } from '../store'
import type { QuizExport } from '../types/quiz-export'
import PersonAvatar from './PersonAvatar.vue'
import ProfileCard from './ProfileCard.vue'
import TabBar from './TabBar.vue'

const props = defineProps<{ slide: WordsSlide; quizExport: QuizExport }>()

const favorites = findFavorites(props.quizExport.quotes, props.quizExport.people)
const tab = ref(0)

const selected = ref(props.slide.all[0]!)
const highest = computed(() => props.slide.all[0]!.count)
const colors = computed(() =>
  pickPersonColors(quotedPeople(props.quizExport), [], store.personColors),
)

const wordEntry = computed(() => {
  const { word } = selected.value
  // It has no picture, so it gets its first letter, like people without one.
  const person = { id: word, name: word, aliases: [], avatar_url: null }
  return { person: { ...person, quote_count: 0, quotes_added: 0 }, headline: word }
})
const wordDetails = computed<EntryDetails>(() => {
  const { people } = props.quizExport
  const { quotes, speakers } = selected.value
  return {
    share: `${speakers} people`,
    ...findMost(
      'Said by',
      quotes.map((quote) => quote.person_id),
      people,
    ),
    quotes: listQuotes(quotes, people),
  }
})

const chosen = shallowRef(favorites[0])
const favorite = shallowRef(chosen.value?.words[0])
const favoriteDetails = computed<EntryDetails>(() => {
  const { word, count, total, quotes } = favorite.value!
  return {
    share:
      count === total
        ? `Nobody else said “${word}”`
        : `${percentage(count, total)} of all quotes with “${word}”`,
    others: [],
    summary: null,
    quotes: listQuotes(quotes, props.quizExport.people),
  }
})

/** What's in the card, for the tab that's open. */
const card = computed(() => {
  if (tab.value === 1 && chosen.value && favorite.value) {
    const { person } = chosen.value
    return {
      entry: { person, headline: person.name },
      details: favoriteDetails.value,
      count: plural(favorite.value.count, 'quote'),
      highlight: favorite.value.forms,
      quotesKey: favorite.value.word,
    }
  }
  return {
    entry: wordEntry.value,
    details: wordDetails.value,
    count: plural(selected.value.count, 'quote'),
    banner: wordDetails.value.others.map(({ person }) => person),
    highlight: selected.value.forms,
  }
})

function choose(entry: (typeof favorites)[number]) {
  chosen.value = entry
  favorite.value = entry.words[0]
}
</script>

<template>
  <TabBar
    v-if="favorites.length"
    v-model="tab"
    class="tabs"
    :names="['Top words', 'Favorite words']"
  />

  <!-- The boxes stay for the other tab, and only what's in them fades. -->
  <div class="details">
    <div class="list">
      <Transition name="fade" mode="out-in">
        <ol v-if="tab === 0" data-scroll-box>
          <li v-for="(entry, i) in slide.all" :key="entry.word">
            <button
              type="button"
              class="row"
              :aria-pressed="entry === selected"
              @click="selected = entry"
            >
              <span class="word">{{ entry.word }}</span>
              <span class="track">
                <span
                  class="bar"
                  :style="{ width: `${(entry.count / highest) * 100}%`, '--order': i }"
                />
              </span>
              <strong>{{ entry.count }}</strong>
            </button>
          </li>
        </ol>
        <ol v-else data-scroll-box>
          <li v-for="entry in favorites" :key="entry.person.id">
            <button
              type="button"
              class="row"
              :aria-pressed="entry === chosen"
              @click="choose(entry)"
            >
              <PersonAvatar :person="entry.person" />
              <span class="name">{{ entry.person.name }}</span>
              <span class="words">
                <strong>{{ entry.words[0]!.word }}</strong><template
                  v-for="{ word } in entry.words.slice(1)"
                  :key="word"
                  >, {{ word }}</template
                >
              </span>
            </button>
          </li>
        </ol>
      </Transition>
    </div>

    <div class="story" aria-live="polite">
      <!-- The same card for both tabs, so that it can fade between them. -->
      <ProfileCard v-bind="card" :colors="colors">
        <div v-if="tab === 1 && chosen" class="chips">
          <button
            v-for="entry in chosen.words"
            :key="entry.word"
            type="button"
            class="chip"
            :aria-pressed="entry === favorite"
            @click="favorite = entry"
          >
            {{ entry.word }} <strong>{{ entry.count }}</strong>
          </button>
        </div>
      </ProfileCard>
    </div>
  </div>
</template>

<style scoped>
.tabs {
  --tab-fill: var(--surface);

  justify-content: center;
}

/* The same size whatever is chosen, so that nothing moves. */
.details {
  display: flex;
  gap: 1.5rem;
  width: 100%;
  max-width: 76rem;
  height: 27rem;
  text-align: left;
}

.list,
.story {
  border-radius: 1rem;
  background: var(--surface);
}

.list {
  padding: 0.75rem;
  flex: 1;
  min-width: 0;
}

ol {
  display: grid;
  align-content: start;
  gap: 0.4rem;
  height: 100%;
  margin: 0;
  padding: 0 0.5rem 0 0;
  overflow-y: auto;
  scrollbar-color: var(--muted) transparent;
  list-style: none;
}

.row {
  --fill: var(--background);
  --fill-hover: var(--raised);

  display: flex;
  align-items: center;
  gap: 1rem;
  width: 100%;
  padding: 0.3rem 0.75rem;
  font-size: 1.1rem;
  text-align: left;
}

.row[aria-pressed='true'] {
  --fill: var(--raised);
  border-color: var(--accent-light);
}

/* On top of the border, because the list would cut off an outline around it. */
.row:focus-visible {
  outline-offset: -0.25rem;
}

.word {
  width: 9rem;
  overflow-wrap: anywhere;
}

.track {
  flex: 1;
}

.bar {
  display: block;
  height: 0.9rem;
  border-radius: 0 0.25rem 0.25rem 0;
  background: var(--accent-light);
}

.row > strong {
  min-width: 2.5ch;
  text-align: right;
}

.name {
  flex: none;
  width: 9rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.words {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.words strong {
  color: var(--text);
}

.story {
  flex: none;
  width: 27rem;
}

@media (prefers-reduced-motion: no-preference) {
  .details {
    --reveal-time: 0.15s;
  }

  .bar {
    animation: fill-bar 0.5s ease-out calc(var(--order) * 0.06s) backwards;
  }
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  margin-top: 0.5rem;
}

.chip {
  --fill: var(--background);
  --fill-hover: var(--raised);

  padding: 0.15rem 0.55rem;
  border-radius: 1rem;
  font-size: 0.95rem;
}

.chip[aria-pressed='true'] {
  --fill: var(--raised);
  border-color: var(--accent-light);
}

.chip strong {
  margin-left: 0.25rem;
  color: var(--accent-light);
}
</style>
