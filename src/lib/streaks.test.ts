import { describe, expect, it } from 'vitest'
import { findRuns, pickNotable, placeInYear, type Run } from './streaks'

function find(...timestamps: string[]) {
  return findRuns(
    timestamps.map((timestamp, i) => ({
      id: `${i}`,
      person_id: 'A',
      quoted_by_id: null,
      quote: 'Hi',
      timestamp,
    })),
  )
}

const day = (time: number) => new Date(time).toISOString().slice(0, 10)
const describeRun = ({ start, end, days, quotes }: Run) =>
  `${days} days, ${day(start)} to ${day(end)}, ${quotes.length} quotes`

describe('findRuns', () => {
  it('finds every streak and silence, with the longest first', () => {
    const { streaks, silences } = find(
      '2026-01-01T10:00:00',
      '2026-01-02T10:00:00',
      '2026-01-06T09:00:00',
      '2026-01-07T09:00:00',
      '2026-01-07T21:00:00',
      '2026-01-08T09:00:00',
      '2026-01-20T10:00:00',
    )
    expect(streaks.map(describeRun)).toEqual([
      '3 days, 2026-01-06 to 2026-01-08, 4 quotes',
      '2 days, 2026-01-01 to 2026-01-02, 2 quotes',
    ])
    expect(silences.map(describeRun)).toEqual([
      '12 days, 2026-01-08 to 2026-01-20, 2 quotes',
      // An hour short of 4.
      '3 days, 2026-01-02 to 2026-01-06, 2 quotes',
    ])
    expect(pickNotable(streaks)).toHaveLength(1)
    expect(pickNotable([])).toEqual([])
  })

  it('has nothing for a single quote', () => {
    expect(find('2026-01-01T10:00:00')).toEqual({ streaks: [], silences: [] })
  })

  it('places runs on the days they cover, also across a new year', () => {
    const { streaks, silences } = find(
      '2026-12-30T10:00:00',
      '2026-12-31T10:00:00',
      '2027-01-01T10:00:00',
      '2027-01-06T10:00:00',
    )
    const inDays = (run: Run, year: number) => {
      const place = placeInYear(run, year)
      return place && [Math.round(place.left * 365), Math.round(place.width * 365)]
    }
    expect(inDays(streaks[0]!, 2026)).toEqual([363, 2])
    expect(inDays(streaks[0]!, 2027)).toEqual([0, 1])
    expect(inDays(streaks[0]!, 2028)).toBeNull()
    // January 2 to 5, because the days around it have a quote.
    expect(inDays(silences[0]!, 2027)).toEqual([1, 4])
  })
})
