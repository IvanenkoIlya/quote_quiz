import type { Quote } from '../types/quiz-export'
import { DAY, getTime } from './calendar'
import { sortByTime } from './quiz'

/** Days in a row with a quote each, or a time without any. */
export interface Run {
  kind: 'streak' | 'silence'
  /** The first day, in milliseconds. A silence starts on the day of the last quote before it. */
  start: number
  /** The last day. A silence ends on the day of the quote that broke it. */
  end: number
  /** Whole days, so a silence from one evening to the next morning isn't one. */
  days: number
  /** Everything from a streak, or the quotes before and after a silence. Oldest first. */
  quotes: Quote[]
}

const MIN_DAYS = 2
/** Shorter ones happen all the time. */
const MIN_NOTABLE_DAYS = 3

function getDay(quote: Quote) {
  return Date.parse(quote.timestamp.slice(0, 10))
}

/** All of them, with the longest first. The quotes have to have a real date. */
export function findRuns(dated: readonly Quote[]) {
  const streaks: Run[] = []
  const silences: (Run & { exact: number })[] = []
  const quotes = sortByTime(dated)
  quotes.forEach((quote, i) => {
    const previous = quotes[i - 1]
    const day = getDay(quote)
    const streak = streaks.at(-1)
    if (streak && day - streak.end <= DAY) {
      streak.end = day
      streak.days = (day - streak.start) / DAY + 1
      streak.quotes.push(quote)
    } else {
      streaks.push({ kind: 'streak', start: day, end: day, days: 1, quotes: [quote] })
    }
    if (previous) {
      const exact = getTime(quote) - getTime(previous)
      silences.push({
        kind: 'silence',
        start: getDay(previous),
        end: day,
        days: Math.floor(exact / DAY),
        quotes: [previous, quote],
        exact,
      })
    }
  })
  return {
    streaks: streaks.filter(({ days }) => days >= MIN_DAYS).sort((a, b) => b.days - a.days),
    silences: silences
      .filter(({ days }) => days >= MIN_DAYS)
      .sort((a, b) => b.exact - a.exact)
      .map(({ exact: _, ...silence }): Run => silence),
  }
}

/** Leaves out the short ones, unless there's nothing longer. Expects the longest first. */
export function pickNotable(runs: readonly Run[]): Run[] {
  const minimum = Math.min(MIN_NOTABLE_DAYS, runs[0]?.days ?? 0)
  return runs.filter(({ days }) => days >= minimum)
}

/** Where to draw a run in a year, from 0 to 1. Null if it isn't in that year. */
export function placeInYear({ kind, start, end }: Run, year: number) {
  const first = Date.UTC(year, 0, 1)
  const length = Date.UTC(year + 1, 0, 1) - first
  // The days around a silence do have quotes.
  const from = kind === 'silence' ? start + DAY : start
  const to = kind === 'silence' ? end : end + DAY
  const left = Math.max(0, (from - first) / length)
  const right = Math.min(1, (to - first) / length)
  return left < right ? { left, width: right - left } : null
}
