<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import type { Person, Quote } from '../types/quiz-export'
import PersonAvatar from './PersonAvatar.vue'
import QuoteText from './QuoteText.vue'

const props = withDefaults(
  defineProps<{
    quote: Quote
    people: Person[]
    /** Whether to show who said it. Until then, nothing on the card may give it away. */
    revealed: boolean
    /** Before the reveal: 1 shows when it was said, and 2 also shows who quoted it. */
    hints?: number
  }>(),
  { hints: 0 },
)

/** Sent when the attributions have faded in, the last part of the reveal. */
const emit = defineEmits<{ revealFinished: [] }>()

/** The quote in the text. When the quote changes, this follows once the old text has faded out. */
const shownQuote = shallowRef(props.quote)

/** Changes straight away, so the avatars can fade while the text changes. */
const pictured = computed(() => findPerson(props.quote.person_id)!)
const speaker = computed(() => findPerson(shownQuote.value.person_id)!)
const headerOpen = computed(() => props.revealed || props.hints >= 1)
const footerOpen = computed(() => props.revealed || props.hints >= 2)

const quotedBy = computed(() => findPerson(shownQuote.value.quoted_by_id)?.name ?? 'Unknown')

/** Empty if the timestamp can't be read. */
const date = computed(() => {
  const parsed = new Date(shownQuote.value.timestamp)
  if (Number.isNaN(parsed.getTime())) return ''
  return parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
})

function findPerson(id: string | null) {
  return props.people.find((person) => person.id === id)
}

/*
 * Changing to another quote: the old text fades out, the box changes size, the new text fades in.
 * In milliseconds, and the text's fade happens twice.
 */
const TEXT_FADE = 80
const RESIZE = 170
const textFade = `${TEXT_FADE}ms`

const card = useTemplateRef('card')
const textVisible = ref(true)
let fadingOut = false
let resizing: Animation | undefined

watch(
  () => props.quote,
  async () => {
    // The change that's already under way will pick up the latest quote.
    if (fadingOut) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      shownQuote.value = props.quote
      return
    }
    if (textVisible.value) {
      textVisible.value = false
      fadingOut = true
      await new Promise((resolve) => setTimeout(resolve, TEXT_FADE))
      fadingOut = false
    }
    if (await swapQuote()) textVisible.value = true
  },
)
onUnmounted(() => resizing?.cancel())

/** Puts the new text in and resizes the box to fit it. False if another change interrupted it. */
async function swapQuote(): Promise<boolean> {
  if (!card.value) return false
  // Partway through a resize, this is the current size, so the next one carries on from there.
  const from = card.value.getBoundingClientRect()
  resizing?.cancel()

  shownQuote.value = props.quote
  // By then QuoteText has picked its text size as well.
  await nextTick()
  if (!card.value) return false
  const to = card.value.getBoundingClientRect()
  // The page may have been scaled differently for the old quote. This keeps the box on screen.
  const space = card.value.parentElement!.getBoundingClientRect()

  resizing = card.value.animate(
    [
      {
        width: `${Math.min(from.width, space.width)}px`,
        height: `${Math.min(from.height, space.height)}px`,
      },
      { width: `${to.width}px`, height: `${to.height}px` },
    ],
    { duration: RESIZE, easing: 'ease-in-out' },
  )
  return resizing.finished.then(
    () => true,
    () => false,
  )
}
</script>

<template>
  <figure ref="card" class="card" :class="{ 'header-open': headerOpen, 'footer-open': footerOpen }">
    <div class="picture">
      <!-- The keys make each person a separate element, so that one fades into the other. -->
      <Transition name="fade">
        <PersonAvatar v-if="revealed" :key="pictured.id" :person="pictured" />
        <PersonAvatar v-else key="mystery" :person="null" />
      </Transition>
    </div>

    <div class="header">
      <div class="clip" :class="{ hidden: !textVisible }">
        <!-- After a hint, the reveal fades from one line to the other. -->
        <Transition name="fade" @after-enter="revealed && emit('revealFinished')">
          <p v-if="revealed" key="revealed" class="attribution">
            <strong>{{ speaker.name }}</strong>
            <span class="faded">{{ date }}</span>
          </p>
          <p v-else-if="headerOpen" key="hint" class="attribution">
            <strong>???</strong>
            <span class="faded">{{ date || 'Date unknown' }}</span>
          </p>
        </Transition>
      </div>
    </div>

    <QuoteText class="text" :class="{ hidden: !textVisible }" :text="shownQuote.quote" />

    <figcaption>
      <div class="clip" :class="{ hidden: !textVisible }">
        <Transition name="fade">
          <p v-if="footerOpen" class="attribution faded">Quoted by {{ quotedBy }}</p>
        </Transition>
      </div>
    </figcaption>
  </figure>
</template>

<style scoped>
.card {
  --avatar-size: 6rem;
  --header-height: 2.25rem;
  --footer-height: 1.75rem;

  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  /* The quote's row takes any change in height. */
  grid-template-rows: auto minmax(0, 1fr) auto;
  column-gap: 2rem;
  width: fit-content;
  min-width: min(100%, 56rem);
  max-width: min(100%, 76rem);
  /* Reserves space above for the header and below for the footer. The box grows into it on the
     reveal, so the quote and the rest of the page stay still. */
  margin: var(--header-height) 0 var(--footer-height);
  padding: 1rem 2rem;
  border-radius: 0.75rem;
  background: var(--surface);
  text-align: left;
  transition: margin var(--reveal-time) ease;
}

.card.header-open {
  margin-top: 0;
}

.card.footer-open {
  margin-bottom: 0;
}

.picture {
  display: grid;
  grid-row: 1 / 3;
  align-self: start;
  /* The avatar is twice its font size. */
  font-size: calc(var(--avatar-size) / 2);
}

/* Both avatars share one spot while they fade. */
.picture > * {
  grid-area: 1 / 1;
}

.text {
  grid-column: 2;
  /* At least as tall as the avatar, so the avatar never adds to the height of the box. */
  align-content: center;
  min-height: var(--avatar-size);
}

/* These open from no height to the height of their text. */
.header,
figcaption {
  display: grid;
  grid-template-rows: 0fr;
  grid-column: 2;
  /* Keeps long names from making the box wider on the reveal. */
  contain: inline-size;
  transition: grid-template-rows var(--reveal-time) ease;
}

.header-open .header,
.footer-open figcaption {
  grid-template-rows: 1fr;
}

.clip {
  display: grid;
  min-height: 0;
  overflow: hidden;
}

/* For changing to another quote. */
.text,
.clip {
  transition: opacity v-bind(textFade) ease;
}

.hidden {
  opacity: 0;
}

.attribution {
  /* Both header lines share one spot while they fade. */
  grid-area: 1 / 1;
  overflow-wrap: anywhere;
}

.header .attribution {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 1rem;
  min-height: var(--header-height);
  font-size: 1.5rem;
}

figcaption .attribution {
  min-height: var(--footer-height);
  padding-top: 0.35rem;
  text-align: right;
}

.faded {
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
