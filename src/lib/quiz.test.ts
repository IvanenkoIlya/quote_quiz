import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseExport } from './load-export'
import { createQuestions, quotedPeople, shuffle, sortByTime } from './quiz'

const sample = parseExport(
  readFileSync(new URL('../../public/sample-quotes.json', import.meta.url), 'utf8'),
)
const everyone = quotedPeople(sample).map((p) => p.id)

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
    const questions = createQuestions(sample, everyone, 100)
    expect(questions).toHaveLength(sample.quotes.length)
    for (const { quote, options } of questions) {
      const ids = options.map((p) => p.id)
      expect(new Set(ids).size).toBe(4)
      expect(ids).toContain(quote.person_id)
      expect(options.every((p) => p.quote_count > 0)).toBe(true)
    }
  })

  it('makes the requested number of questions without repeating a quote', () => {
    const ids = createQuestions(sample, everyone, 10).map((q) => q.quote.id)
    expect(ids).toHaveLength(10)
    expect(new Set(ids).size).toBe(10)
  })

  it('only uses included people', () => {
    const included = everyone.slice(0, 4)
    for (const { options } of createQuestions(sample, included, 100)) {
      expect(options.map((p) => p.id).sort()).toEqual([...included].sort())
    }
  })

  it('refuses fewer than 4 people', () => {
    expect(() => createQuestions(sample, everyone.slice(0, 3), 5)).toThrow('at least 4')
  })
})
