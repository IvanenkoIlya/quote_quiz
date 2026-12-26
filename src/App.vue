<script setup lang="ts">
import QuestionScreen from './components/QuestionScreen.vue'
import QuizSummaryScreen from './components/QuizSummaryScreen.vue'
import QuoteBrowserScreen from './components/QuoteBrowserScreen.vue'
import QuoteSummaryScreen from './components/QuoteSummaryScreen.vue'
import SettingsScreen from './components/SettingsScreen.vue'
import UploadScreen from './components/UploadScreen.vue'
import WelcomeScreen from './components/WelcomeScreen.vue'
import { store } from './store'
</script>

<template>
  <main>
    <UploadScreen v-if="store.screen === 'upload' || !store.quizExport" />
    <SettingsScreen v-else-if="store.screen === 'settings'" :quiz-export="store.quizExport" />
    <WelcomeScreen v-else-if="store.screen === 'welcome'" :quiz-export="store.quizExport" />
    <!-- The key gives each question a fresh component, so no answer carries over. -->
    <QuestionScreen
      v-else-if="store.screen === 'question'"
      :key="store.questionIndex"
      :question="store.questions[store.questionIndex]!"
      :people="store.quizExport.people"
    />
    <QuizSummaryScreen v-else-if="store.screen === 'quiz-summary'" />
    <QuoteBrowserScreen
      v-else-if="store.screen === 'quote-browser'"
      :quiz-export="store.quizExport"
    />
    <QuoteSummaryScreen v-else :quiz-export="store.quizExport" />
  </main>
</template>
