import { reactive } from 'vue'
import { createQuestions, quotedPeople, type Mix, type Order, type Question } from './lib/quiz'
import { createRecap, type DetailedSlide, type RecapSlide } from './lib/recap'
import type { QuizExport } from './types/quiz-export'

/** In the order they're shown. */
export type Screen =
  | 'upload'
  | 'settings'
  | 'welcome'
  | 'question'
  | 'quiz-summary'
  | 'recap'
  | 'quote-summary'
  | 'recap-details'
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
  recap: [] as RecapSlide[],
  recapIndex: 0,
  /** The part of the recap that's shown in full. */
  details: null as DetailedSlide | null,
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

export function startRecap() {
  if (!store.quizExport) return
  store.recap = createRecap(store.quizExport)
  store.recapIndex = 0
  store.screen = 'recap'
}

export function nextSlide() {
  if (store.recapIndex + 1 < store.recap.length) store.recapIndex++
  else endRecap()
}

export function endRecap() {
  store.screen = 'quote-summary'
}

export function openDetails(slide: DetailedSlide) {
  store.details = slide
  store.screen = 'recap-details'
}
