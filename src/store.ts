import { reactive } from 'vue'
import type { QuizExport } from './types/quiz-export'

export type Screen = 'load' | 'summary'

export const store = reactive({
  screen: 'load' as Screen,
  quizExport: null as QuizExport | null,
})

export function openExport(quizExport: QuizExport) {
  store.quizExport = quizExport
  store.screen = 'summary'
}

export function reset() {
  store.quizExport = null
  store.screen = 'load'
}
