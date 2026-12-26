<script setup lang="ts">
import { computed } from 'vue'
import type { Person, Quote } from '../types/quiz-export'
import PersonAvatar from './PersonAvatar.vue'
import QuoteText from './QuoteText.vue'

const props = defineProps<{
  quote: Quote
  people: Person[]
  /** Whether to show who said it. Until then, nothing on the card may give it away. */
  revealed: boolean
}>()

/** Sent when the attribution has faded in, which is the last part of the reveal. */
const emit = defineEmits<{ revealFinished: [] }>()

const speaker = computed(() => findPerson(props.quote.person_id)!)
const quotedBy = computed(() => findPerson(props.quote.quoted_by_id)?.name ?? 'Unknown')

/** Empty if the timestamp can't be read. */
const date = computed(() => {
  const parsed = new Date(props.quote.timestamp)
  if (Number.isNaN(parsed.getTime())) return ''
  return parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
})

function findPerson(id: string | null) {
  return props.people.find((person) => person.id === id)
}
</script>

<template>
  <figure class="card" :class="{ revealed }">
    <div class="picture">
      <!-- The keys make these two separate elements, so that one fades into the other. -->
      <Transition name="fade">
        <PersonAvatar v-if="revealed" key="speaker" :person="speaker" />
        <PersonAvatar v-else key="mystery" :person="null" />
      </Transition>
    </div>
    <QuoteText class="text" :text="quote.quote" />
    <figcaption>
      <div class="clip">
        <Transition name="fade" @after-enter="emit('revealFinished')">
          <p v-if="revealed" class="attribution">
            <strong>— {{ speaker.name }}</strong>
            <span class="details">
              Quoted by {{ quotedBy }}<template v-if="date"> · {{ date }}</template>
            </span>
          </p>
        </Transition>
      </div>
    </figcaption>
  </figure>
</template>

<style scoped>
.card {
  --attribution-height: 2.25rem;

  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  column-gap: 2rem;
  width: fit-content;
  min-width: min(100%, 56rem);
  max-width: min(100%, 76rem);
  /* Reserves the attribution's space around the box. The box grows into it on the reveal, so the
     rest of the page stays still. */
  margin: calc(var(--attribution-height) / 2) 0;
  padding: 1rem 2rem;
  border-radius: 1.5rem;
  background: var(--surface);
  text-align: left;
  transition: margin var(--reveal-time) ease;
}

.card.revealed {
  margin-block: 0;
}

.picture {
  display: grid;
  /* The avatar is twice its font size. */
  font-size: 3rem;
}

/* Both avatars share one spot while they fade. */
.picture > * {
  grid-area: 1 / 1;
}

/* Opens from no height to the height of the attribution. */
figcaption {
  display: grid;
  grid-column: 1 / -1;
  grid-template-rows: 0fr;
  /* Keeps a long attribution from making the box wider on the reveal. */
  contain: inline-size;
  transition: grid-template-rows var(--reveal-time) ease;
}

.revealed figcaption {
  grid-template-rows: 1fr;
}

.clip {
  min-height: 0;
  overflow: hidden;
}

.attribution {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: flex-end;
  gap: 0 1rem;
  min-height: var(--attribution-height);
  padding-top: 0.5rem;
  font-size: 1.25rem;
  text-align: right;
  overflow-wrap: anywhere;
}

.details {
  color: var(--muted);
  font-size: 1rem;
}

/* Lets the box open a little before the text appears. */
.attribution.fade-enter-active {
  transition-delay: 0.2s;
}

@media (prefers-reduced-motion: reduce) {
  .attribution.fade-enter-active {
    transition-delay: 0s;
  }
}
</style>
