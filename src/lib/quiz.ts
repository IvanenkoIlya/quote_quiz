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

/**
 * Picks random quotes by the included people, who are also the only answer options.
 * TODO: balance wrong answers using quote_count and quotes_added. They're purely random for now.
 */
export function createQuestions(
  quizExport: QuizExport,
  includedIds: readonly string[],
  count: number,
): Question[] {
  const people = quotedPeople(quizExport).filter((person) => includedIds.includes(person.id))
  if (people.length < OPTION_COUNT) {
    throw new Error(`A quiz needs at least ${OPTION_COUNT} people.`)
  }
  const quotes = quizExport.quotes.filter((quote) => includedIds.includes(quote.person_id))

  return shuffle(quotes)
    .slice(0, count)
    .map((quote) => {
      const speaker = people.find((person) => person.id === quote.person_id)!
      const others = shuffle(people.filter((person) => person !== speaker))
      return { quote, options: shuffle([speaker, ...others.slice(0, OPTION_COUNT - 1)]) }
    })
}
