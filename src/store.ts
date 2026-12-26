import { reactive } from 'vue'
import { createQuestions, quotedPeople, type Mix, type Order, type Question } from './lib/quiz'
import type { QuizExport } from './types/quiz-export'

/** In the order they're shown. */
export type Screen =
  | 'upload'
  | 'settings'
  | 'welcome'
  | 'question'
  | 'quiz-summary'
  | 'quote-summary'
  | 'quote-browser'

export const store = reactive({
  screen: 'upload' as Screen,
  quizExport: null as QuizExport | null,
  /** People whose quotes are in the quiz, and who can be answer options. */
  includedIds: [] as string[],
  questionCount: 10,
  /** Use every available quote, even when the included people change. */
  allQuestions: false,
  mix: 'even' as Mix,
  order: 'shuffled' as Order,
  /** Whether players can ask for hints: when it was said, then who quoted it. */
  hints: true,
  questions: [] as Question[],
  questionIndex: 0,
  /** Lower than the number of questions if the quiz was skipped. */
  answeredCount: 0,
  correctCount: 0,
})

export function openExport(quizExport: QuizExport) {
  store.quizExport = quizExport
  store.includedIds = quotedPeople(quizExport).map((person) => person.id)
  store.questionCount = Math.min(10, quizExport.quotes.length)
  store.allQuestions = false
  store.screen = 'settings'
}

export function closeExport() {
  store.quizExport = null
  store.questions = []
  store.screen = 'upload'
}

export function startQuiz() {
  if (!store.quizExport) return
  store.questions = createQuestions(store.quizExport, {
    includedIds: store.includedIds,
    count: store.questionCount,
    mix: store.mix,
    order: store.order,
  })
  store.questionIndex = 0
  store.answeredCount = 0
  store.correctCount = 0
  store.screen = 'question'
}

export function nextQuestion() {
  if (store.questionIndex + 1 < store.questions.length) store.questionIndex++
  else endQuiz()
}

export function endQuiz() {
  store.screen = 'quiz-summary'
}
