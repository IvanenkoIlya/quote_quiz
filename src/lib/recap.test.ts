import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { QuizExport } from '../types/quiz-export'
import { parseExport } from './load-export'
import {
  compareInvolvement,
  createRecap,
  getSlideId,
  summarize,
  rankPeriod,
  type FactsSlide,
  type RankingSlide,
  type StatSlide,
} from './recap'

const sample = parseExport(readFileSync(new URL('./test-export.json', import.meta.url), 'utf8'))

/** Makes a file out of [who said it, who added it, when] for each quote. */
function make(quotes: [string, string | null, string?][]): QuizExport {
  const names = [...new Set(quotes.flatMap(([speaker, quoter]) => [speaker, quoter ?? speaker]))]
  return {
    ...sample,
    quote_count: quotes.length,
    people: names.map((name) => ({
      id: name,
      name,
      aliases: [],
      avatar_url: null,
      quote_count: quotes.filter(([speaker]) => speaker === name).length,
      quotes_added: quotes.filter(([, quoter]) => quoter === name).length,
    })),
    quotes: quotes.map(([person_id, quoted_by_id, timestamp], i) => ({
      id: `${i}`,
      person_id,
      quoted_by_id,
      quote: 'Hi',
      timestamp: timestamp ?? '2026-01-09T00:00:00',
    })),
  }
}

function stat(quizExport: QuizExport, title: string) {
  return createRecap(quizExport).find((slide) => slide.title === title) as StatSlide | undefined
}

function ranking(quizExport: QuizExport, title: string) {
  const slide = createRecap(quizExport).find((slide) => slide.title === title)
  return (slide as RankingSlide | undefined)?.entries.map(
    ({ headline, count, place }) => `${place}. ${headline}: ${count}`,
  )
}

function winners(quizExport: QuizExport, title: string) {
  return stat(quizExport, title)?.winners.map(({ headline, detail }) => `${headline}: ${detail}`)
}

describe('createRecap', () => {
  it('has every slide for the sample, ending with the most quoted', () => {
    expect(createRecap(sample).map((slide) => slide.title)).toEqual([
      'Sample Server 2026',
      'By the numbers',
      'Busiest month',
      'Favorite weekday',
      'Streaks & silences',
      'Short & long',
      'Dynamic duos',
      'Self-promoters',
      'Added the most quotes',
      'Most quoted',
    ])
    expect(winners(sample, 'Busiest month')).toEqual(['July: 3 quotes'])
  })

  it('only has the intro and totals for a file without quotes', () => {
    expect(createRecap(make([])).map((slide) => slide.kind)).toEqual(['intro', 'totals'])
  })

  it('ignores placeholder dates', () => {
    const quotes = make([
      ['A', 'B', '2026-01-09T00:00:00'],
      ['A', 'B', '2026-01-09T00:00:00'],
      ['A', 'B', '2026-01-09T00:00:00'],
      ['A', 'B', '2026-05-01T10:00:00'],
      ['A', 'B', '2026-05-02T10:00:00'],
    ])
    expect(winners(quotes, 'Busiest month')).toEqual(['May: 2 quotes'])
    const bars = stat(quotes, 'Busiest month')!.bars
    expect(bars).toHaveLength(12)
    expect(bars[0]).toEqual({ label: 'Jan', period: '2026-01', count: 0, isTop: false })
    expect(bars[4]).toEqual({ label: 'May', period: '2026-05', count: 2, isTop: true })
  })

  it('ranks the people of a month or a day', () => {
    const slide = stat(
      make([
        ['A', 'B', '2026-07-01T10:00:00'],
        ['A', 'C', '2026-07-02T10:00:00'],
        ['B', 'C', '2026-07-02T11:00:00'],
        ['C', null, '2026-05-02T11:00:00'],
      ]),
      'Busiest month',
    )!
    const lists = (period: string) =>
      rankPeriod(slide, period).lists.map(({ entries }) =>
        entries.map(({ headline, count }) => `${headline}: ${count}`),
      )
    expect(rankPeriod(slide, '2026-07').count).toBe(3)
    expect(lists('2026-07')).toEqual([
      ['A: 2', 'B: 1'],
      ['C: 2', 'B: 1'],
    ])
    expect(lists('2026-07-01')).toEqual([['A: 1'], ['B: 1']])
    expect(lists('2026-05')).toEqual([['C: 1'], []])
  })

  it('finds the busiest day, weekday and hour', () => {
    const quotes = make([
      // A Saturday.
      ['A', 'B', '2026-03-28T21:00:00'],
      ['B', 'A', '2026-03-28T21:30:00'],
      ['A', 'B', '2026-03-28T13:00:00'],
      ['A', 'C', '2026-04-04T21:00:00'],
      ['A', 'C', '2026-04-06T00:15:00'],
    ])
    expect(winners(quotes, 'Most quotable day')).toEqual([
      'Saturday, March 28: 3 quotes from 2 people',
    ])
    expect(winners(quotes, 'Favorite weekday')).toEqual(['Saturday: 4 quotes'])
    expect(winners(quotes, 'Quote o’clock')).toEqual(['9 pm: 3 quotes'])
    const hours = stat(quotes, 'Quote o’clock')!
    expect(hours.bars).toHaveLength(24)
    expect(hours.clockHours).toEqual([21])
    expect(hours.bars[0]).toMatchObject({ label: '12 am', count: 1 })
    expect(rankPeriod(hours, 'hour-21').count).toBe(3)
    expect(rankPeriod(stat(quotes, 'Favorite weekday')!, 'weekday-1').count).toBe(1)
  })

  it('finds the longest streak and silence, and what broke it', () => {
    const facts = (quotes: Parameters<typeof make>[0]) =>
      (
        createRecap(make(quotes)).find((slide) => slide.title === 'Streaks & silences') as
          FactsSlide | undefined
      )?.facts.map(({ headline, detail, quote }) => [
        headline,
        // Dates are formatted with some unusual spaces.
        quote?.person_id ?? detail?.replace(/\s/g, ' '),
      ])
    expect(
      facts([
        // Not in order, like in a real file.
        ['C', 'A', '2026-03-12T09:00:00'],
        ['A', 'B', '2026-02-27T10:00:00'],
        ['A', 'B', '2026-02-28T23:00:00'],
        ['B', 'A', '2026-03-01T01:00:00'],
        ['B', 'A', '2026-03-01T10:00:00'],
      ]),
    ).toEqual([
      ['3 days in a row', 'Feb 27 – Mar 1'],
      // An hour short of 11.
      ['10 days of silence', 'Mar 1 – 12'],
      ['Hi', 'C'],
    ])
    expect(facts([['A', 'B', '2026-02-27T10:00:00']])).toBeUndefined()
  })

  it('compares listeners and talkers, except people who did neither', () => {
    const { people } = make([
      ...Array(60).fill(['Talker', 'Listener']),
      ...Array(40).fill(['Listener', 'Listener']),
      ['Guest', 'Talker'],
    ])
    const nobody = { ...people[0]!, name: 'Nobody', quote_count: 0, quotes_added: 0 }
    expect(
      compareInvolvement([nobody, ...people]).map((entry) => [entry.person.name, entry.listening]),
    ).toEqual([
      ['Listener', 71],
      ['Talker', 2],
      ['Guest', 0],
    ])
  })

  it('has one summary card for the times, and none for the lengths', () => {
    const cards = summarize(createRecap(sample))
    expect(cards.map(({ title }) => title)).toEqual(['Busiest times', 'Streaks & silences'])
    expect(cards[0]!.rows.map(({ label }) => label)).toEqual(['Month', 'Weekday'])
    expect(summarize(createRecap(make([])))).toEqual([])
  })

  it('uses custom texts, and the normal ones for the rest', () => {
    const texts = {
      totals: { subtitle: 'Wow' },
      quoted: { title: 'Hall of Shame' },
      streaks: { title: 'Hall of Shame' },
      times: { title: 'When' },
    }
    const slides = createRecap(sample, texts)
    const quoted = slides.at(-1)!
    expect(getSlideId(quoted)).toBe('quoted')
    expect(quoted.title).toBe('Hall of Shame')
    expect(quoted.teaser).toBe('Who said the most memorable things?')
    expect(slides[1]).toMatchObject({ title: 'By the numbers', teaser: 'Wow' })
    expect(summarize(slides, texts).map(({ id, title }) => [id, title])).toEqual([
      ['times', 'When'],
      ['streaks', 'Hall of Shame'],
    ])
  })

  it('compares years if there are several, including empty ones', () => {
    const quotes = make([
      ['A', 'B', '2023-01-09T10:00:00'],
      ['A', 'B', '2025-01-09T10:00:00'],
      ['A', 'B', '2025-06-09T10:00:00'],
    ])
    expect(winners(quotes, 'Busiest year')).toEqual(['2025: 2 quotes'])
    expect(stat(quotes, 'Busiest year')!.bars.map((bar) => bar.count)).toEqual([1, 0, 2])
  })

  it('ranks the three pairs with the most quotes, each direction separately', () => {
    const quotes = make([
      ...Array(2).fill(['A', 'B']),
      ...Array(4).fill(['B', 'A']),
      ...Array(3).fill(['A', 'C']),
      ['B', 'C'],
    ])
    expect(ranking(quotes, 'Dynamic duos')).toEqual([
      '1. A quoted B: 4',
      '2. C quoted A: 3',
      '3. B quoted A: 2',
    ])
  })

  it('has everyone in the full lists, except with a count of 0', () => {
    const list = (title: string) => {
      const slide = createRecap(sample).find((slide) => slide.title === title) as RankingSlide
      return slide.all.map(({ headline, count, place }) => `${place}. ${headline}: ${count}`)
    }
    expect(list('Most quoted')).toHaveLength(6)
    expect(list('Most quoted').at(-1)).toBe('6. Gus: 1')
    expect(list('Self-promoters')).toEqual(['1. Alex: 2', '2. Bea: 1', '2. Eli: 1'])
    // Also has the pairs with only one quote, which aren't in the top 3.
    expect(list('Dynamic duos')[0]).toBe('1. Dana quoted Alex: 3')
    expect(list('Dynamic duos').at(-1)).toMatch(/^4\. .*: 1$/)
  })

  it('leaves quotes of yourself, unknown quoters and counts of 1 out of the pairs', () => {
    const quotes = make([
      ...Array(3).fill(['A', 'A']),
      ...Array(3).fill(['A', null]),
      ...Array(2).fill(['A', 'B']),
      ['B', 'A'],
    ])
    expect(ranking(quotes, 'Dynamic duos')).toEqual(['1. B quoted A: 2'])
    expect(ranking(quotes, 'Self-promoters')).toEqual(['1. A: 3'])
    expect(ranking(make([['A', 'B']]), 'Dynamic duos')).toBeUndefined()
  })

  it('shows small ties, but skips big ones and counts of 1', () => {
    const inMonths = (count: number, perMonth: number) =>
      make(
        Array.from({ length: count * perMonth }, (_, i) => [
          'A',
          'B',
          `2026-0${1 + (i % count)}-01T10:00:0${i}`,
        ]),
      )
    expect(winners(inMonths(3, 2), 'Busiest month')).toHaveLength(3)
    expect(winners(inMonths(4, 2), 'Busiest month')).toBeUndefined()
    expect(winners(inMonths(1, 1), 'Busiest month')).toBeUndefined()
  })

  it('gives entries with the same count the same place', () => {
    expect(ranking(sample, 'Added the most quotes')).toEqual([
      '1. Alex: 6',
      '2. Bea: 4',
      '2. Dana: 4',
    ])
    expect(ranking(sample, 'Dynamic duos')).toEqual([
      '1. Dana quoted Alex: 3',
      '2. Bea quoted Alex: 2',
      '2. Cam quoted Bea: 2',
    ])
    expect(ranking(sample, 'Self-promoters')).toEqual(['1. Alex: 2', '2. Bea: 1', '2. Eli: 1'])
  })
})
