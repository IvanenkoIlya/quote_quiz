<script setup lang="ts">
import { computed, onMounted, onUnmounted, useTemplateRef } from 'vue'
import QuestionScreen from './components/QuestionScreen.vue'
import QuizSummaryScreen from './components/QuizSummaryScreen.vue'
import QuoteBrowserScreen from './components/QuoteBrowserScreen.vue'
import QuotePickerScreen from './components/QuotePickerScreen.vue'
import QuoteSummaryScreen from './components/QuoteSummaryScreen.vue'
import RecapDetailsScreen from './components/RecapDetailsScreen.vue'
import RecapScreen from './components/RecapScreen.vue'
import SettingsScreen from './components/SettingsScreen.vue'
import UploadScreen from './components/UploadScreen.vue'
import WelcomeScreen from './components/WelcomeScreen.vue'
import { fitPage, pageOverflows } from './lib/fit-page'
import { store } from './store'

const main = useTemplateRef('main')

// Catches anything that makes a page too big after it opened, like an error message.
const observer = new ResizeObserver(() =>
  requestAnimationFrame(() => {
    if (pageOverflows()) fitPage()
  }),
)

onMounted(() => {
  fitPage()
  observer.observe(main.value!)
  window.addEventListener('resize', fitPage)
})
onUnmounted(() => {
  observer.disconnect()
  window.removeEventListener('resize', fitPage)
})

/** Each question and recap slide counts as a new page. That also means no answer carries over. */
const pageKey = computed(() => {
  if (store.screen === 'question') return `question-${store.questionIndex}`
  if (store.screen === 'recap') return `recap-${store.recapIndex}`
  return store.screen
})

/** Stops a page from being used while it fades out, e.g. by a double press of Enter. */
function disable(page: Element) {
  ;(page as HTMLElement).inert = true
  // Browsers only take the focus off an inert button a moment later, so Enter would still work.
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}
</script>

<template>
  <main ref="main">
    <!-- The new page only exists once the old one has gone, so that's when it's fitted. -->
    <Transition name="page" mode="out-in" @before-leave="disable" @enter="fitPage">
      <div :key="pageKey" class="page">
        <UploadScreen v-if="store.screen === 'upload' || !store.quizExport" />
        <SettingsScreen v-else-if="store.screen === 'settings'" :quiz-export="store.quizExport" />
        <WelcomeScreen v-else-if="store.screen === 'welcome'" :quiz-export="store.quizExport" />
        <QuestionScreen
          v-else-if="store.screen === 'question'"
          :index="store.questionIndex"
          :question="store.questions[store.questionIndex]!"
          :people="store.quizExport.people"
        />
        <QuizSummaryScreen v-else-if="store.screen === 'quiz-summary'" />
        <RecapScreen
          v-else-if="store.screen === 'recap'"
          :slide="store.recap[store.recapIndex]!"
          :is-last="store.recapIndex + 1 === store.recap.length"
        />
        <QuotePickerScreen
          v-else-if="store.screen === 'quote-picker'"
          :quiz-export="store.quizExport"
        />
        <QuoteBrowserScreen
          v-else-if="store.screen === 'quote-browser'"
          :quiz-export="store.quizExport"
        />
        <RecapDetailsScreen
          v-else-if="store.screen === 'recap-details' && store.details"
          :slide="store.details"
          :quiz-export="store.quizExport"
        />
        <QuoteSummaryScreen v-else :quiz-export="store.quizExport" />
      </div>
    </Transition>
  </main>
</template>
