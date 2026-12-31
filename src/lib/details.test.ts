import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { describeEntry } from './details'
import { parseExport } from './load-export'
import { createRecap, type RankingTopic } from './recap'

const sample = parseExport(readFileSync(new URL('./test-export.json', import.meta.url), 'utf8'))

function details(topic: RankingTopic, headline: string) {
  const slide = createRecap(sample).find((s) => s.kind === 'ranking' && s.topic === topic)!
  if (slide.kind !== 'ranking') throw new Error('Not a ranking')
  const entry = slide.all.find((e) => e.headline === headline)!
  return { ...describeEntry(sample, topic, entry), count: entry.count }
}

describe('describeEntry', () => {
  it('describes who was quoted', () => {
    const { share, others, summary, quotes } = details('quoted', 'Alex')
    expect(share).toBe('36% of all quotes')
    expect(summary).toBe('Quoted by Dana • 3 times')
    expect(others).toHaveLength(3)
    expect(others[0]!.person.name).toBe('Dana')
    expect(quotes).toHaveLength(8)
    expect(quotes[0]!.note).toMatch(/^Quoted by \w+ • \w+, \w+ \d+, 2026$/)
  })

  it('describes who added quotes, without counting quotes of themselves', () => {
    const { share, others, summary, quotes } = details('added', 'Dana')
    expect(share).toBe('18% of all quotes')
    expect(summary).toBe('Quoted Alex • 3 times')
    // There are only two, so there's no third picture.
    expect(others.map(({ person }) => person.name)).toEqual(['Alex', 'Cam'])
    expect(others[1]!.summary).toBe('Quoted Cam • 1 time')
    expect(quotes).toHaveLength(4)
  })

  it('counts the people who are tied if there are too many to name', () => {
    const { others, summary } = details('added', 'Alex')
    expect(summary).toBe('Quoted 4 people • 1 time each')
    expect(others).toHaveLength(3)
    expect(others.map(({ person }) => person.name)).not.toContain('Alex')
  })

  it('describes who quoted themselves, and how often others did', () => {
    const { share, others, summary, quotes } = details('self', 'Alex')
    expect(share).toBe('33% of the quotes Alex added')
    expect(summary).toMatch(/^Quoted by others \d times$/)
    expect(others[0]!.person.name).toBe('Dana')
    expect(quotes).toHaveLength(2)
  })

  it('describes pairs in both directions', () => {
    const never = details('pairs', 'Dana quoted Alex')
    expect(never.share).toBe('75% of the quotes Dana added')
    expect(never.summary).toBe('Alex never quoted Dana back')
    const back = details('pairs', 'Bea quoted Alex')
    expect(back.summary).toBe('Alex quoted Bea back 1 time')
    expect(back.others.map(({ person }) => person.name)).toEqual(['Alex'])
    expect(back.quotes).toHaveLength(2)
  })

  it('lists as many quotes as each entry counts', () => {
    for (const slide of createRecap(sample)) {
      if (slide.kind !== 'ranking') continue
      for (const entry of slide.all) {
        expect(describeEntry(sample, slide.topic, entry).quotes).toHaveLength(entry.count)
      }
    }
  })
})
