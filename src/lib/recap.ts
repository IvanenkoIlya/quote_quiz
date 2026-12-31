import type { Person, QuizExport, Quote } from '../types/quiz-export'
import {
  coversSeveralYears,
  datedQuotes,
  describeDays,
  describePeriod,
  isInPeriod,
} from './calendar'
import { quotedPeople, sortByTime, sortPeople } from './quiz'
import { findRuns } from './streaks'
import { rankWords, type RankedWord } from './words'

/** What came out on top. */
export interface Winner {
  headline: string
  detail: string
}

export interface Bar {
  /** The quotes it counts. See `isInPeriod`. */
  period: string
  label: string
  count: number
  isTop: boolean
}

/** One person's share of a bar. */
export interface BarPart {
  label: string
  count: number
  color: string
}

export interface RankingEntry {
  /** The person it's about. In a pair, the one who added the quotes. */
  person: Person
  /** Only for pairs: the person who was quoted. */
  quoted?: Person
  headline: string
  count: number
  /** Entries with the same count share a place. */
  place: number
}

/** Opens the recap, without giving anything away. */
export interface IntroSlide {
  kind: 'intro'
  title: string
  teaser: string
  /** Everyone who was quoted. */
  people: Person[]
}

export interface TotalsSlide {
  kind: 'totals'
  title: string
  /** Only if there's a custom one. */
  teaser?: string
  quoteCount: number
  personCount: number
}

export type StatTopic = 'month' | 'year' | 'day' | 'weekday' | 'hour'

export interface StatSlide {
  kind: 'stat'
  topic: StatTopic
  title: string
  /** A shorter title, for between the other ones. */
  tab: string
  /** Shown before the reveal. */
  teaser: string
  /** More than one if it's a tie. */
  winners: Winner[]
  bars: Bar[]
  /** Reveals the winners on a clock instead of in the bars. From 0 to 23. */
  clockHours?: number[]
  /** The quotes that are counted, which are the ones with a real date. */
  quotes: Quote[]
  people: Person[]
}

export type RankingTopic = 'pairs' | 'self' | 'added' | 'quoted'

export interface RankingSlide {
  kind: 'ranking'
  topic: RankingTopic
  title: string
  teaser: string
  /** What the counts are, if the title doesn't make that clear. */
  unit?: string
  /** The top 3, with the winner first. */
  entries: RankingEntry[]
  /** Everyone with a count of at least 1. */
  all: RankingEntry[]
}

/** Something that's revealed on its own. */
export interface Fact {
  label: string
  /** The text of the quote, if there is one. */
  headline: string
  detail?: string
  /** For the summary. */
  short?: string
  quote?: Quote
}

export interface FactsSlide {
  kind: 'facts'
  topic: 'streaks' | 'lengths'
  title: string
  teaser: string
  facts: Fact[]
  people: Person[]
}

export interface WordsSlide {
  kind: 'words'
  title: string
  teaser: string
  /** The top 3, with the winner first. */
  entries: RankedWord[]
  /** Every word that's in enough quotes. */
  all: RankedWord[]
}

export interface BalanceEntry {
  person: Person
  added: number
  said: number
  /** The percentage of the two together that they added. */
  listening: number
}

/** A slide with more to show than fits on it. */
export type DetailedSlide = StatSlide | RankingSlide | FactsSlide | WordsSlide
export type RecapSlide = IntroSlide | TotalsSlide | DetailedSlide

/** What a slide is about. Unlike its title, this is never customized. */
export type SlideId =
  Exclude<RecapSlide, { topic: string }>['kind'] | Extract<RecapSlide, { topic: string }>['topic']

export function getSlideId(slide: RecapSlide): SlideId {
  return 'topic' in slide ? slide.topic : slide.kind
}

export interface SlideText {
  title?: string
  subtitle?: string
}

/** Replaces the normal texts. `times` is for all of the stats about time together. */
export type SlideTexts = Partial<Record<SlideId | 'times', SlideText>>

/** A stat needs a count of at least this, or it isn't worth showing. */
const MIN_COUNT = 2
/** A stat with more things tied for first isn't worth showing either. */
const MAX_TIED = 3
const RANKING_SIZE = 3
/** How many of the busiest days to compare. */
const DAY_COUNT = 5

/** For all of the stats about time together. */
const TIMES_TITLE = 'Busiest times'

export function getTimesTitle(texts: SlideTexts): string {
  return texts.times?.title ?? TIMES_TITLE
}

const MONTHS = Array.from({ length: 12 }, (_, month) =>
  new Date(2000, month).toLocaleString('en', { month: 'long' }),
)

export function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

/** Everything tied for the highest count, or nothing if that isn't worth showing. */
function findTop<T extends { count: number }>(items: readonly T[]): T[] {
  const highest = Math.max(0, ...items.map((item) => item.count))
  if (highest < MIN_COUNT) return []
  const top = items.filter((item) => item.count === highest)
  return top.length <= MAX_TIED ? top : []
}

interface Time {
  period: string
  label: string
  count: number
  winner: Winner
}

function createStat(
  text: Pick<StatSlide, 'topic' | 'title' | 'tab' | 'teaser'>,
  times: Time[],
  quotes: Quote[],
  people: Person[],
): StatSlide {
  const top = findTop(times)
  return {
    kind: 'stat',
    ...text,
    winners: top.map((time) => time.winner),
    bars: times.map((time) => ({
      label: time.label,
      period: time.period,
      count: time.count,
      isTop: top.includes(time),
    })),
    quotes,
    people,
  }
}

function countIn(quotes: readonly Quote[], period: string) {
  return quotes.filter((quote) => isInPeriod(quote, period)).length
}

/** By month, or by year if the file covers more than one. */
function busiestTime(quotes: Quote[], people: Person[]): StatSlide {
  const years = quotes.map((quote) => Number(quote.timestamp.slice(0, 4)))
  const firstYear = Math.min(...years)
  const byYear = new Set(years).size > 1

  const times = byYear
    ? Array.from({ length: Math.max(...years) - firstYear + 1 }, (_, i) => {
        const name = String(firstYear + i)
        return { name, label: name, period: name }
      })
    : MONTHS.map((name, month) => ({
        name,
        label: name.slice(0, 3),
        period: `${firstYear}-${String(month + 1).padStart(2, '0')}`,
      }))

  return createStat(
    {
      topic: byYear ? 'year' : 'month',
      title: byYear ? 'Busiest year' : 'Busiest month',
      tab: byYear ? 'Year' : 'Month',
      teaser: 'When were we at our most quotable?',
    },
    times.map(({ name, label, period }) => {
      const count = countIn(quotes, period)
      return { label, period, count, winner: { headline: name, detail: plural(count, 'quote') } }
    }),
    quotes,
    people,
  )
}

/** Compares the busiest days, in the order they happened. */
function busiestDay(quotes: Quote[], people: Person[]): StatSlide {
  const byDate = new Map<string, Quote[]>()
  for (const quote of quotes) {
    const date = quote.timestamp.slice(0, 10)
    byDate.set(date, [...(byDate.get(date) ?? []), quote])
  }
  const severalYears = coversSeveralYears(quotes)
  const format = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Date(date).toLocaleDateString('en', {
      timeZone: 'UTC',
      day: 'numeric',
      year: severalYears ? 'numeric' : undefined,
      ...options,
    })
  const days = [...byDate]
    .sort(([a, inA], [b, inB]) => inB.length - inA.length || a.localeCompare(b))
    // Any that are tied for first have to be there, or it would look like fewer are tied.
    .filter(([, inDay], i, all) => i < DAY_COUNT || inDay.length === all[0]![1].length)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, inDay]) => {
      const speakers = new Set(inDay.map((quote) => quote.person_id)).size
      return {
        period,
        label: format(period, { month: 'short' }),
        count: inDay.length,
        winner: {
          headline: format(period, { month: 'long', weekday: 'long' }),
          detail: `${plural(inDay.length, 'quote')} from ${speakers} ${speakers === 1 ? 'person' : 'people'}`,
        },
      }
    })
  return createStat(
    {
      topic: 'day',
      title: 'Most quotable day',
      tab: 'Day',
      teaser: 'Which day got completely out of hand?',
    },
    days,
    quotes,
    people,
  )
}

function favoriteWeekday(quotes: Quote[], people: Person[]): StatSlide {
  return createStat(
    {
      topic: 'weekday',
      title: 'Favorite weekday',
      tab: 'Weekday',
      teaser: 'Which day of the week brings out the best in us?',
    },
    Array.from({ length: 7 }, (_, weekday) => {
      const period = `weekday-${weekday}`
      const headline = describePeriod(period)
      const count = countIn(quotes, period)
      return {
        period,
        label: headline.slice(0, 3),
        count,
        winner: { headline, detail: plural(count, 'quote') },
      }
    }),
    quotes,
    people,
  )
}

function busiestHour(quotes: Quote[], people: Person[]): StatSlide {
  const slide = createStat(
    {
      topic: 'hour',
      title: 'Quote o’clock',
      tab: 'Time',
      teaser: 'At what hour should you watch your words?',
    },
    Array.from({ length: 24 }, (_, hour) => {
      const period = `hour-${hour}`
      const label = describePeriod(period)
      const count = countIn(quotes, period)
      return {
        period,
        label,
        count,
        winner: { headline: label, detail: plural(count, 'quote') },
      }
    }),
    quotes,
    people,
  )
  return { ...slide, clockHours: slide.bars.flatMap((bar, hour) => (bar.isTop ? [hour] : [])) }
}

/** The most days in a row with a quote, the longest time without one, and what ended that. */
function streaks(quotes: Quote[], people: Person[]): FactsSlide {
  const { streaks, silences } = findRuns(quotes)
  const severalYears = coversSeveralYears(quotes)
  const facts: Fact[] = []
  const [streak] = streaks
  if (streak) {
    facts.push({
      label: 'Longest streak',
      headline: `${streak.days} days in a row`,
      short: `${streak.days} days`,
      detail: describeDays(streak.start, streak.end, severalYears),
    })
  }
  const [silence] = silences
  if (silence) {
    const breaker = silence.quotes[1]!
    facts.push(
      {
        label: 'Longest silence',
        headline: `${silence.days} days of silence`,
        short: `${silence.days} days`,
        detail: describeDays(silence.start, silence.end, severalYears),
      },
      { label: 'What broke the silence', headline: breaker.quote, quote: breaker },
    )
  }
  return {
    kind: 'facts',
    topic: 'streaks',
    title: 'Streaks & silences',
    teaser: 'How long could we keep it up? And how long could we keep quiet?',
    facts,
    people,
  }
}

function shortestAndLongest({ quotes, people }: QuizExport): FactsSlide {
  // Counts an emoji as one character. The oldest one wins a tie.
  const sorted = sortByTime(quotes)
    .map((quote) => ({ quote, length: [...quote.quote].length }))
    .sort((a, b) => a.length - b.length)
  const shortest = sorted[0]
  const longest = sorted.find(({ length }) => length === sorted.at(-1)!.length)
  const describe = (label: string, { quote, length }: (typeof sorted)[number]): Fact => ({
    label,
    headline: quote.quote,
    detail: plural(length, 'character'),
    quote,
  })
  return {
    kind: 'facts',
    topic: 'lengths',
    title: 'Short & long',
    teaser: 'Who kept it brief, and who really didn’t?',
    facts:
      shortest && longest && shortest.length < longest.length
        ? [describe('Shortest quote', shortest), describe('Longest quote', longest)]
        : [],
    people,
  }
}

function wordsOfTheYear(quizExport: QuizExport): WordsSlide {
  const all = rankWords(quizExport.quotes)
  return {
    kind: 'words',
    title: 'Words of the year',
    teaser: 'What couldn’t we stop talking about?',
    entries: all.slice(0, RANKING_SIZE),
    all,
  }
}

/** Compares how much people added with how much they said, from listeners to talkers. */
export function compareInvolvement(people: readonly Person[]): BalanceEntry[] {
  const total = (person: Person) => person.quotes_added + person.quote_count
  const share = (person: Person) => person.quotes_added / total(person)
  return people
    .filter(total)
    .sort((a, b) => share(b) - share(a) || total(b) - total(a))
    .map((person) => ({
      person,
      added: person.quotes_added,
      said: person.quote_count,
      listening: Math.round(share(person) * 100),
    }))
}

/** How often each person quoted each other person, or themselves. Skips unknown quoters. */
function countQuoting(quizExport: QuizExport) {
  const people = new Map(quizExport.people.map((person) => [person.id, person]))
  const counts = new Map<string, { quoter: Person; speaker: Person; count: number }>()
  for (const { quoted_by_id, person_id } of quizExport.quotes) {
    const quoter = quoted_by_id === null ? undefined : people.get(quoted_by_id)
    const speaker = people.get(person_id)
    if (!quoter || !speaker) continue
    const key = JSON.stringify([quoter.id, speaker.id])
    const entry = counts.get(key) ?? { quoter, speaker, count: 0 }
    entry.count++
    counts.set(key, entry)
  }
  return [...counts.values()]
}

type Quoting = ReturnType<typeof countQuoting>

type Unranked = Omit<RankingEntry, 'place'>

/** Sorts by count and adds the places. The top 3 only has counts of at least `minCount`. */
function rank(items: readonly Unranked[], minCount = 1) {
  const all = items
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .map((item) => ({
      ...item,
      place: 1 + items.filter((other) => other.count > item.count).length,
    }))
  return { all, entries: all.filter(({ count }) => count >= minCount).slice(0, RANKING_SIZE) }
}

export function rankPeople(people: readonly Person[], getCount: (person: Person) => number) {
  return rank(people.map((person) => ({ person, headline: person.name, count: getCount(person) })))
}

/** Who was quoted and who added quotes in a period. */
export function rankPeriod({ quotes, people }: StatSlide, period: string) {
  const inPeriod = quotes.filter((quote) => isInPeriod(quote, period))
  const rankBy = (field: 'person_id' | 'quoted_by_id') =>
    rankPeople(people, (person) => inPeriod.filter((quote) => quote[field] === person.id).length)
      .all
  return {
    count: inPeriod.length,
    lists: [
      { title: 'Most quoted', entries: rankBy('person_id') },
      { title: 'Added the most quotes', entries: rankBy('quoted_by_id') },
    ],
  }
}

/** Each direction counts separately. Quoting yourself has its own slide. */
function rankPairs(quoting: Quoting) {
  return rank(
    quoting
      .filter(({ quoter, speaker }) => quoter !== speaker)
      .map(({ quoter, speaker, count }) => ({
        person: quoter,
        quoted: speaker,
        headline: `${quoter.name} quoted ${speaker.name}`,
        count,
      })),
    MIN_COUNT,
  )
}

function countSelfQuotes(quoting: Quoting, person: Person) {
  return quoting.find((q) => q.quoter === person && q.speaker === person)?.count ?? 0
}

/**
 * The slides of the recap, building up to the most quoted person. Covers everyone in the file,
 * including people left out of the quiz. Leaves out stats without a clear winner.
 */
export function createRecap(quizExport: QuizExport, texts: SlideTexts = {}): RecapSlide[] {
  const { people, quotes } = quizExport
  const quoting = countQuoting(quizExport)
  const speakers = quotedPeople(quizExport)
  const dated = datedQuotes(quotes)
  const slides: RecapSlide[] = [
    {
      kind: 'intro',
      title: `${quizExport.server_name} ${quizExport.timeframe}`,
      teaser: 'Let’s look back at everything we said',
      people: sortPeople(speakers),
    },
    {
      kind: 'totals',
      title: 'By the numbers',
      quoteCount: quotes.length,
      personCount: speakers.length,
    },
    busiestTime(dated, people),
    favoriteWeekday(dated, people),
    busiestDay(dated, people),
    busiestHour(dated, people),
    streaks(dated, people),
    wordsOfTheYear(quizExport),
    shortestAndLongest(quizExport),
    {
      kind: 'ranking',
      topic: 'pairs',
      title: 'Dynamic duos',
      teaser: 'Who couldn’t stop quoting whom?',
      unit: 'time',
      ...rankPairs(quoting),
    },
    {
      kind: 'ranking',
      topic: 'self',
      title: 'Self-promoters',
      teaser: 'Who quoted themselves the most?',
      unit: 'time',
      ...rankPeople(people, (person) => countSelfQuotes(quoting, person)),
    },
    {
      kind: 'ranking',
      topic: 'added',
      title: 'Added the most quotes',
      teaser: 'Who was always listening?',
      ...rankPeople(people, (person) => person.quotes_added),
    },
    {
      kind: 'ranking',
      topic: 'quoted',
      title: 'Most quoted',
      teaser: 'Who said the most memorable things?',
      ...rankPeople(people, (person) => person.quote_count),
    },
  ]
  return slides
    .filter((slide) => {
      if (slide.kind === 'stat') return slide.winners.length > 0
      if (slide.kind === 'facts') return slide.facts.length > 0
      return !('entries' in slide) || slide.entries.length > 0
    })
    .map((slide) => {
      const { title = slide.title, subtitle = slide.teaser } = texts[getSlideId(slide)] ?? {}
      return { ...slide, title, teaser: subtitle } as RecapSlide
    })
}

/** A part of the summary that isn't a ranking of people. */
export interface SummaryCard {
  id: SlideId | 'times'
  title: string
  rows: { label: string; value: string }[]
  /** What it opens. */
  slide: DetailedSlide
}

/**
 * The times share a card. The shortest and longest quote don't have one.
 */
export function summarize(slides: readonly RecapSlide[], texts: SlideTexts = {}): SummaryCard[] {
  const cards: SummaryCard[] = []
  const times = slides.filter((slide) => slide.kind === 'stat')
  if (times.length) {
    cards.push({
      id: 'times',
      title: getTimesTitle(texts),
      rows: times.map(({ tab, winners }) => ({
        label: tab,
        value: winners.map(({ headline }) => headline).join(' & '),
      })),
      slide: times[0]!,
    })
  }
  for (const slide of slides) {
    if (slide.kind === 'facts' && slide.topic === 'streaks') {
      const rows = slide.facts.flatMap(({ label, short }) => (short ? { label, value: short } : []))
      cards.push({ id: slide.topic, title: slide.title, rows, slide })
    } else if (slide.kind === 'words') {
      const rows = slide.entries.map(({ word, count }) => ({ label: word, value: `${count}×` }))
      cards.push({ id: slide.kind, title: slide.title, rows, slide })
    }
  }
  return cards
}
