import { describe, expect, it } from 'vitest'
import { createCalendar, describePeriod } from './calendar'

function quotesOn(...dates: string[]) {
  return dates.map((date, i) => ({
    id: `${i}`,
    person_id: 'A',
    quoted_by_id: 'B',
    quote: 'Hi',
    timestamp: `${date}T10:00:0${i}`,
  }))
}

describe('createCalendar', () => {
  it('has every day of the year, in weeks from Sunday to Saturday', () => {
    const days = createCalendar([], 2026)
    expect(days).toHaveLength(365)
    // 1 January 2026 was a Thursday.
    expect(days[0]).toEqual({ date: '2026-01-01', count: 0, level: 0, week: 1, weekday: 5 })
    expect(days[3]).toMatchObject({ date: '2026-01-04', week: 2, weekday: 1 })
    expect(days.at(-1)).toMatchObject({ date: '2026-12-31', week: 53, weekday: 5 })
    expect(createCalendar([], 2028)).toHaveLength(366)
  })

  it('counts the quotes of each day, compared to the busiest one', () => {
    const july = Array(4).fill('2026-07-14')
    const days = createCalendar(quotesOn(...july, '2026-03-01', '2025-07-14'), 2026)
    expect(days.filter((day) => day.count).map((day) => [day.date, day.count, day.level])).toEqual([
      ['2026-03-01', 1, 1],
      ['2026-07-14', 4, 4],
    ])
  })
})

it('keeps single quotes dark in a quiet year', () => {
  expect(createCalendar(quotesOn('2026-01-01'), 2026)[0]!.level).toBe(1)
})

describe('describePeriod', () => {
  it('describes years, months and days', () => {
    expect(describePeriod('2026')).toBe('2026')
    expect(describePeriod('2026-07')).toBe('July 2026')
    expect(describePeriod('2026-07-14')).toBe('Tue, Jul 14, 2026')
  })
})
