<script setup lang="ts">
import LoadScreen from './components/LoadScreen.vue'
import SummaryScreen from './components/SummaryScreen.vue'
import { store } from './store'
</script>

<template>
  <main>
    <SummaryScreen
      v-if="store.screen === 'summary' && store.quizExport"
      :quiz-export="store.quizExport"
    />
    <LoadScreen v-else />
  </main>
</template>
