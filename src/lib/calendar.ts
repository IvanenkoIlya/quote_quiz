import type { Quote } from '../types/quiz-export'

export interface Day {
  /** Like "2026-07-14", the same as the start of a quote's timestamp. */
  date: string
  count: number
  /** From 0 (no quotes) to 4 (close to the busiest day of the year). */
  level: number
  /** The column in the calendar, from 1. Weeks start on Sunday. */
  week: number
  /** The row in the calendar, from 1. */
  weekday: number
}

export const LEVELS = 4
/** In milliseconds. */
export const DAY = 24 * 60 * 60 * 1000

/** How bright to show a count, from 0 (none) to `LEVELS` (close to the highest count). */
export function getLevel(count: number, highest: number) {
  // At least one step per quote, so that single quotes are never the brightest.
  return Math.ceil((count / Math.max(LEVELS, highest)) * LEVELS)
}

/** Every day of a year. Uses UTC throughout, where every day has 24 hours. */
export function createCalendar(quotes: readonly Quote[], year: number): Day[] {
  const counts = new Map<string, number>()
  for (const { timestamp } of quotes) {
    const date = timestamp.slice(0, 10)
    counts.set(date, (counts.get(date) ?? 0) + 1)
  }

  const start = Date.UTC(year, 0, 1)
  const length = (Date.UTC(year + 1, 0, 1) - start) / DAY
  const offset = new Date(start).getUTCDay()
  const days = Array.from({ length }, (_, i) => {
    const date = new Date(start + i * DAY).toISOString().slice(0, 10)
    return {
      date,
      count: counts.get(date) ?? 0,
      week: 1 + Math.floor((offset + i) / 7),
      weekday: 1 + ((offset + i) % 7),
    }
  })
  const highest = Math.max(...days.map((day) => day.count))
  return days.map((day) => ({ ...day, level: getLevel(day.count, highest) }))
}

/** From 0 for Sunday. */
export function getWeekday({ timestamp }: Quote) {
  return new Date(timestamp.slice(0, 10)).getUTCDay()
}

/**
 * Whether a quote is from a period: a date like "2026", "2026-07" or "2026-07-14", an hour of any
 * day like "hour-21", or a day of any week like "weekday-6".
 */
export function isInPeriod(quote: Quote, period: string) {
  const [kind, value] = period.split('-')
  if (kind === 'hour') return Number(quote.timestamp.slice(11, 13)) === Number(value)
  if (kind === 'weekday') return getWeekday(quote) === Number(value)
  return quote.timestamp.startsWith(period)
}

/** Turns a period into something readable. */
export function describePeriod(period: string): string {
  const [kind, value] = period.split('-')
  if (kind === 'hour') return `${Number(value) % 12 || 12} ${Number(value) < 12 ? 'am' : 'pm'}`
  // January 2, 2000 was a Sunday.
  if (kind === 'weekday') {
    return new Date(2000, 0, 2 + Number(value)).toLocaleString('en', { weekday: 'long' })
  }
  const [, month, day] = period.split('-')
  return new Date(period).toLocaleDateString('en', {
    timeZone: 'UTC',
    year: 'numeric',
    month: month && (day ? 'short' : 'long'),
    day: day && 'numeric',
    weekday: day && 'short',
  } as Intl.DateTimeFormatOptions)
}

/** In milliseconds. As if it's UTC, where every day has 24 hours. */
export function getTime({ timestamp }: Quote) {
  return Date.parse(`${timestamp.slice(0, 19)}Z`)
}

/**
 * Leaves out dates that can't be trusted: bulk-imported quotes all have the same placeholder, and
 * two quotes are never really added in the same microsecond.
 */
export function datedQuotes(quotes: readonly Quote[]): Quote[] {
  const uses = new Map<string, number>()
  for (const { timestamp } of quotes) uses.set(timestamp, (uses.get(timestamp) ?? 0) + 1)
  return quotes.filter(
    (quote) =>
      uses.get(quote.timestamp) === 1 &&
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/.test(quote.timestamp) &&
      !Number.isNaN(getTime(quote)),
  )
}

/** Turns two times into something like "Jan 11 – 19". */
export function describeDays(from: number, to: number, withYear: boolean) {
  return new Intl.DateTimeFormat('en', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: withYear ? 'numeric' : undefined,
  }).formatRange(from, to)
}

export function coversSeveralYears(quotes: readonly Quote[]) {
  return new Set(quotes.map((quote) => quote.timestamp.slice(0, 4))).size > 1
}
