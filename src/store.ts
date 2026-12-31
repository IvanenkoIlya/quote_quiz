import { reactive } from 'vue'
import { createQuestions, quotedPeople, type Mix, type Order, type Question } from './lib/quiz'
import type { Customization } from './lib/customization'
import { createRecap, type DetailedSlide, type RecapSlide, type SlideTexts } from './lib/recap'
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
  | 'quote-picker'
  | 'quote-browser'

interface LoadedFile<T> {
  name: string
  content: T
}

export const store = reactive({
  screen: 'upload' as Screen,
  /** What was chosen on the first page. Only used from there on once it's started. */
  quotesFile: null as LoadedFile<QuizExport> | null,
  customizationFile: null as LoadedFile<Customization> | null,
  quizExport: null as QuizExport | null,
  /** The custom colors, by the person's id. */
  personColors: new Map<string, string>(),
  slideTexts: {} as SlideTexts,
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
  /** Whose quotes to browse, by id. Null for everyone's. */
  browsedPersonId: null as string | null,
})

export function openExport(
  quizExport: QuizExport,
  personColors: Map<string, string>,
  slideTexts: SlideTexts,
) {
  store.quizExport = quizExport
  store.personColors = personColors
  store.slideTexts = slideTexts
  store.includedIds = quotedPeople(quizExport).map((person) => person.id)
  store.questionCount = Math.min(10, quizExport.quotes.length)
  store.allQuestions = false
  store.screen = 'settings'
}

/** Both files stay chosen, so that only one of them can be replaced. */
export function changeFiles() {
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
  store.recap = createRecap(store.quizExport, store.slideTexts)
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

export function openQuotePicker() {
  store.browsedPersonId = null
  store.screen = 'quote-picker'
}

export function browseQuotes(personId: string | null) {
  store.browsedPersonId = personId
  store.screen = 'quote-browser'
}

export function openDetails(slide: DetailedSlide) {
  store.details = slide
  store.screen = 'recap-details'
}
