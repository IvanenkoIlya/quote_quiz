import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseExport } from './load-export'
import {
  createQuestions,
  quotedPeople,
  shuffle,
  sortByTime,
  type Mix,
  type QuizOptions,
} from './quiz'

const sample = parseExport(
  readFileSync(new URL('../../public/sample-quotes.json', import.meta.url), 'utf8'),
)
const everyone = quotedPeople(sample).map((p) => p.id)

function create(options: Partial<QuizOptions>) {
  return createQuestions(sample, {
    includedIds: everyone,
    count: 100,
    mix: 'random',
    order: 'shuffled',
    ...options,
  })
}

/** How many questions each person is the answer to, by person id. */
function countPerPerson(options: Partial<QuizOptions>) {
  const counts = Object.fromEntries((options.includedIds ?? everyone).map((id) => [id, 0]))
  for (const { quote } of create(options)) counts[quote.person_id]!++
  return counts
}

describe('shuffle', () => {
  it('keeps every item and leaves the original alone', () => {
    const items = [1, 2, 3, 4, 5]
    expect(shuffle(items).sort()).toEqual([1, 2, 3, 4, 5])
    expect(items).toEqual([1, 2, 3, 4, 5])
  })
})

describe('sortByTime', () => {
  it('sorts oldest first, keeps ties in file order, and copes with microseconds', () => {
    const times = [
      '2026-03-14T21:05:12.418234',
      '2026-01-09T00:00:00',
      '2026-03-14T21:05:12.418233',
      '2026-01-09T00:00:00',
      '2026-03-14T21:05:12',
    ]
    const quotes = times.map((timestamp, i) => ({ ...sample.quotes[0]!, id: `${i}`, timestamp }))
    expect(sortByTime(quotes).map((q) => q.id)).toEqual(['1', '3', '4', '2', '0'])
  })
})

describe('createQuestions', () => {
  it('gives each question 4 different quoted people, including the speaker', () => {
    const questions = create({})
    expect(questions).toHaveLength(sample.quotes.length)
    for (const { quote, options } of questions) {
      const ids = options.map((p) => p.id)
      expect(new Set(ids).size).toBe(4)
      expect(ids).toContain(quote.person_id)
      expect(options.every((p) => p.quote_count > 0)).toBe(true)
    }
  })

  it('makes the requested number of questions without repeating a quote', () => {
    const ids = create({ count: 10 }).map((q) => q.quote.id)
    expect(ids).toHaveLength(10)
    expect(new Set(ids).size).toBe(10)
  })

  it('only uses included people', () => {
    const included = everyone.slice(0, 4)
    for (const { options } of create({ includedIds: included })) {
      expect(options.map((p) => p.id).sort()).toEqual([...included].sort())
    }
  })

  it('refuses fewer than 4 people', () => {
    expect(() => create({ includedIds: everyone.slice(0, 3) })).toThrow('at least 4')
  })

  it('spreads questions more evenly than chance, without being countable', () => {
    // 6 people with 10 quotes each.
    const quotes = Array.from({ length: 60 }, (_, i) => ({
      ...sample.quotes[0]!,
      id: `${i}`,
      person_id: everyone[i % 6]!,
    }))
    const RUNS = 1000
    const run = (mix: Mix) => {
      const totals = Object.fromEntries(everyone.map((id) => [id, 0]))
      let spread = 0
      let exactlyEven = 0
      for (let i = 0; i < RUNS; i++) {
        const counts = Object.fromEntries(everyone.map((id) => [id, 0]))
        const options = { includedIds: everyone, count: 12, mix, order: 'shuffled' } as const
        for (const { quote } of createQuestions({ ...sample, quotes }, options)) {
          counts[quote.person_id]!++
          totals[quote.person_id]!++
        }
        const values = Object.values(counts)
        const difference = Math.max(...values) - Math.min(...values)
        spread += difference / RUNS
        if (difference === 0) exactlyEven++
      }
      return { totals, spread, exactlyEven }
    }
    const even = run('even')
    expect(even.spread).toBeLessThan(run('random').spread - 0.8)
    expect(even.exactlyEven).toBeLessThan(RUNS / 4)
    // Nobody is favoured: 12 questions for 6 people is 2 each.
    for (const total of Object.values(even.totals)) {
      expect(Math.abs(total / RUNS - 2)).toBeLessThan(0.2)
    }
  })

  it('gives people with few quotes a fair share too, when the mix is even', () => {
    const RUNS = 1000
    const totals = { even: 0, random: 0 }
    const gus = everyone[5]! // Has 1 of the 22 quotes.
    for (const mix of ['even', 'random'] as const) {
      for (let i = 0; i < RUNS; i++) totals[mix] += countPerPerson({ mix, count: 6 })[gus]!
    }
    expect(totals.even).toBeGreaterThan(totals.random * 2)
  })

  it('uses every quote once when asked for all of them, whatever the mix', () => {
    for (const mix of ['even', 'random'] as const) {
      const ids = create({ mix }).map((q) => q.quote.id)
      expect(ids).toHaveLength(sample.quotes.length)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  it('can go from oldest to newest', () => {
    const times = create({ mix: 'even', order: 'chronological', count: 15 }).map(
      (q) => q.quote.timestamp,
    )
    expect(times).toHaveLength(15)
    expect(times).toEqual([...times].sort())
  })

  it('shows active people more often as wrong answers, but nobody too rarely', () => {
    const RUNS = 300
    const totals = Object.fromEntries(everyone.map((id) => [id, 0]))
    for (let run = 0; run < RUNS; run++) {
      const counts = Object.fromEntries(everyone.map((id) => [id, 0]))
      for (const { quote, options } of create({ mix: 'even', count: 10 })) {
        for (const { id } of options) if (id !== quote.person_id) counts[id]!++
      }
      for (const id of everyone) {
        expect(counts[id]).toBeGreaterThan(0)
        totals[id]! += counts[id]!
      }
    }
    // Alex has the most quotes, and Gus has only one.
    const [alex, gus] = [totals[everyone[0]!]! / RUNS, totals[everyone[5]!]! / RUNS]
    expect(alex).toBeGreaterThan(gus * 2)
  })

  it('shows equally active people equally often as wrong answers', () => {
    const people = everyone.map((id) => ({
      ...sample.people.find((p) => p.id === id)!,
      quote_count: 4,
      quotes_added: 4,
    }))
    const quotes = Array.from({ length: 24 }, (_, i) => ({
      ...sample.quotes[0]!,
      id: `${i}`,
      person_id: everyone[i % 6]!,
    }))
    for (let run = 0; run < 50; run++) {
      const counts = Object.fromEntries(everyone.map((id) => [id, 0]))
      const questions = createQuestions(
        { ...sample, people, quotes },
        { includedIds: everyone, count: 24, mix: 'even', order: 'shuffled' },
      )
      for (const { quote, options } of questions) {
        for (const { id } of options) if (id !== quote.person_id) counts[id]!++
      }
      // 24 questions with 3 wrong answers each, for 6 people: 12 each.
      for (const count of Object.values(counts)) expect(Math.abs(count - 12)).toBeLessThanOrEqual(2)
    }
  })
})
