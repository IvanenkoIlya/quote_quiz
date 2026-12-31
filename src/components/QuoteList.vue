<script setup lang="ts">
import type { ListedQuote } from '../lib/details'
import { splitByWords } from '../lib/words'

/** Scrolls if there isn't enough room. The quotes fade in one by one, from the top. */
withDefaults(
  defineProps<{
    quotes: ListedQuote[]
    title?: string
    /** Words to make stand out. */
    highlight?: string[]
    /** Has to change along with the quotes, to fade to the new ones and start from the top. */
    listKey?: string
  }>(),
  { title: 'Quotes', highlight: () => [] },
)
</script>

<template>
  <section>
    <h3>{{ title }}</h3>
    <Transition name="fade" mode="out-in">
      <ul :key="listKey" data-scroll-box>
        <!-- What's further down is out of sight, so it doesn't have to wait longer. -->
        <li v-for="(quote, i) in quotes" :key="quote.id" :style="{ '--order': Math.min(i, 8) }">
          <!-- All on one line, because the quote keeps its line breaks. -->
          <blockquote>
            <component
              :is="isMatch ? 'mark' : 'span'"
              v-for="({ text, isMatch }, i) in splitByWords(quote.text, highlight)"
              :key="i"
              >{{ text }}</component
            >
          </blockquote>
          <p class="note">{{ quote.note }}</p>
        </li>
      </ul>
    </Transition>
  </section>
</template>

<style scoped>
section {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  margin-top: 0.75rem;
  padding: 0.6rem 0.4rem 0.4rem 0.85rem;
  border-radius: 0.75rem;
  background: var(--background);
}

h3 {
  margin: 0 0.5rem 0 0;
  padding-bottom: 0.4rem;
  /* Stays there while the list scrolls. Bolder than between the quotes. */
  border-bottom: 0.15rem solid var(--control-hover);
  font-size: 0.95rem;
}

ul {
  flex: 1;
  min-height: 0;
  /* Keeps the top of the scroll bar clear of the line above it. */
  margin: 0.5rem 0 0;
  padding: 0 0.9rem 0 0;
  overflow-y: auto;
  scrollbar-color: var(--muted) transparent;
  list-style: none;
}

li {
  padding: 0.6rem 0;
}

@media (prefers-reduced-motion: no-preference) {
  li {
    animation: appear 0.3s ease calc(var(--order) * 0.08s) backwards;
  }
}

/* The rest of the space is above the list. */
li:first-child {
  padding-top: 0.1rem;
}

li + li {
  border-top: 0.1rem solid var(--raised);
}

blockquote {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 600;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.note {
  margin-top: 0.25rem;
  font-size: 0.95rem;
  overflow-wrap: anywhere;
}

mark {
  padding: 0 0.2em;
  border-radius: 0.25rem;
  background: var(--accent);
  color: var(--text);
}
</style>
