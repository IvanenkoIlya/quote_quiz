import type { Person, QuizExport, Quote } from '../types/quiz-export'

export const OPTION_COUNT = 4

export interface Question {
  quote: Quote
  /** Shuffled. Exactly one of them said the quote. */
  options: Person[]
}

export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j]!, result[i]!]
  }
  return result
}

/** Picks a random item. One with twice the weight is twice as likely. */
function pickWeighted<T>(items: readonly T[], weight: (item: T) => number): T {
  let rest = Math.random() * items.reduce((total, item) => total + weight(item), 0)
  for (const item of items) {
    rest -= weight(item)
    if (rest < 0) return item
  }
  // Only reached if rounding leaves a tiny bit over.
  return items.at(-1)!
}

/** Oldest first. Quotes with the same timestamp keep their order from the file. */
export function sortByTime(quotes: readonly Quote[]): Quote[] {
  // ISO 8601 text sorts correctly as it is, down to the microseconds a Date would drop.
  return [...quotes].sort((a, b) =>
    a.timestamp < b.timestamp ? -1 : a.timestamp > b.timestamp ? 1 : 0,
  )
}

/** People who can be answers. The others only added quotes. */
export function quotedPeople(quizExport: QuizExport): Person[] {
  return quizExport.people.filter((person) => person.quote_count > 0)
}

/** `even` spreads the questions roughly evenly across people. `random` favours people with more quotes. */
export type Mix = 'even' | 'random'
export type Order = 'shuffled' | 'chronological'

export interface QuizOptions {
  /** Whose quotes to use. They're also the only answer options. */
  includedIds: readonly string[]
  count: number
  mix: Mix
  order: Order
}

/** What's left of a person's chance to be picked again, each time they're picked for a question. */
const REPEAT_CHANCE = 1 / 3

/**
 * Picks a random person for each question, but less likely the more often they've been picked.
 * Strict turns would be more even, but then players could work out who's left by counting.
 */
function pickEvenly(quotes: readonly Quote[], count: number): Quote[] {
  const byPerson = new Map<string, Quote[]>()
  for (const quote of shuffle(quotes)) {
    byPerson.set(quote.person_id, [...(byPerson.get(quote.person_id) ?? []), quote])
  }
  let left = [...byPerson.values()].map((personQuotes) => ({
    quotes: personQuotes,
    timesPicked: 0,
  }))
  const picked: Quote[] = []
  while (left.length > 0 && picked.length < count) {
    // Counted from the least picked person, so the chances don't become too small to add up.
    const fewest = Math.min(...left.map((person) => person.timesPicked))
    const person = pickWeighted(left, (p) => REPEAT_CHANCE ** (p.timesPicked - fewest))
    picked.push(person.quotes.pop()!)
    person.timesPicked++
    left = left.filter((p) => p.quotes.length > 0)
  }
  return picked
}

/**
 * Returns a function that picks the wrong answers for one question after another.
 *
 * People who are more active in the file show up more often. If everyone showed up equally, people
 * with few quotes would nearly always be a wrong answer, and players would learn to ignore them.
 */
function createWrongAnswerPicker(people: readonly Person[]) {
  // The square root keeps the most active people from being in every question.
  const weight = (person: Person) => Math.sqrt(person.quote_count + person.quotes_added)

  // How many appearances each person is owed. The random start makes every quiz different.
  const owed = new Map(people.map((person) => [person, Math.random()]))

  return (speaker: Person): Person[] => {
    const others = people.filter((person) => person !== speaker)
    const totalWeight = others.reduce((total, person) => total + weight(person), 0)
    for (const person of others) {
      const share = ((OPTION_COUNT - 1) * weight(person)) / totalWeight
      owed.set(person, owed.get(person)! + share)
    }
    const picked = others.sort((a, b) => owed.get(b)! - owed.get(a)!).slice(0, OPTION_COUNT - 1)
    for (const person of picked) owed.set(person, owed.get(person)! - 1)
    return picked
  }
}

export function createQuestions(quizExport: QuizExport, options: QuizOptions): Question[] {
  const { includedIds, count, mix, order } = options
  const people = quotedPeople(quizExport).filter((person) => includedIds.includes(person.id))
  if (people.length < OPTION_COUNT) {
    throw new Error(`A quiz needs at least ${OPTION_COUNT} people.`)
  }
  const quotes = quizExport.quotes.filter((quote) => includedIds.includes(quote.person_id))
  const picked = mix === 'even' ? pickEvenly(quotes, count) : shuffle(quotes).slice(0, count)

  const pickWrongAnswers = createWrongAnswerPicker(people)

  // Shuffled first either way, so quotes with the same timestamp aren't grouped by person.
  const shuffled = shuffle(picked)
  return (order === 'chronological' ? sortByTime(shuffled) : shuffled).map((quote) => {
    const speaker = people.find((person) => person.id === quote.person_id)!
    return { quote, options: shuffle([speaker, ...pickWrongAnswers(speaker)]) }
  })
}

/** People with a picture first, then alphabetical. Not by quote count, which would be a spoiler. */
export function sortPeople(people: readonly Person[]): Person[] {
  return [...people].sort(
    (a, b) =>
      Number(b.avatar_url !== null) - Number(a.avatar_url !== null) || a.name.localeCompare(b.name),
  )
}
