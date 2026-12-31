import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { matchCustomization, parseCustomization } from './customization'
import { ExportError, parseExport } from './load-export'

function read(path: string) {
  return readFileSync(new URL(path, import.meta.url), 'utf8')
}

const sample = parseExport(read('./test-export.json'))

function parse(content: unknown) {
  return parseCustomization(JSON.stringify(content))
}

function match(content: unknown, people = sample.people) {
  return matchCustomization(parse(content), { ...sample, people })
}

function person(id: string, name: string, aliases: string[] = []) {
  return { id, name, aliases, avatar_url: null, quote_count: 1, quotes_added: 0 }
}

describe('parseCustomization', () => {
  it('reads colors and texts', () => {
    expect(
      parse({
        colors: { Alex: ' #EF4444 ', Bea: '#3Bf' },
        slides: { intro: { title: ' Hi ', subtitle: 'There' }, times: { title: 'When' } },
      }),
    ).toEqual({
      colors: { Alex: '#ef4444', Bea: '#33bbff' },
      slides: { intro: { title: 'Hi', subtitle: 'There' }, times: { title: 'When' } },
      problems: [],
    })
  })

  it('treats empty values as left out', () => {
    expect(
      parse({ colors: { Alex: '', Bea: null }, slides: { intro: { title: '', subtitle: ' ' } } }),
    ).toEqual({ colors: {}, slides: {}, problems: [] })
  })

  it('skips what it cannot use, and says so', () => {
    const { colors, slides, problems } = parse({
      colours: {},
      colors: { Alex: 'red', Bea: '#38bdf8' },
      slides: {
        constructor: { title: 'No' },
        intro: { title: 5, teaser: 'No', subtitle: 'Yes' },
        times: { subtitle: 'No' },
        words: 'No',
      },
    })
    expect(colors).toEqual({ Bea: '#38bdf8' })
    expect(slides).toEqual({ intro: { subtitle: 'Yes' } })
    expect(problems).toHaveLength(7)
  })

  it('rejects files that are something else', () => {
    expect(() => parseCustomization('{"colors": {},}')).toThrow(ExportError)
    expect(() => parse([])).toThrow(ExportError)
    expect(() => parse({})).toThrow(/no “colors” or “slides”/)
    expect(() => parseCustomization(read('./test-export.json'))).toThrow(/quotes file/)
  })
})

describe('matchCustomization', () => {
  const people = [person('1', 'Alex', ['Al']), person('2', 'Al'), person('3', 'Bea', ['B', 'Bee'])]

  it('finds people by name first, then by alias', () => {
    const { personColors, problems } = match(
      { colors: { ' AL ': '#111111', alex: '#222222', bee: '#333333' } },
      people,
    )
    expect([...personColors]).toEqual([
      ['2', '#111111'],
      ['1', '#222222'],
      ['3', '#333333'],
    ])
    expect(problems).toEqual([])
  })

  it('reports names that are unknown, unclear or for the same person', () => {
    const { personColors, problems } = match(
      { colors: { Zed: '#111111', Bea: '#222222', B: '#333333', Cam: '#444444' } },
      [...people, person('4', 'Cam'), person('5', 'cam')],
    )
    expect([...personColors]).toEqual([['3', '#222222']])
    expect(problems).toHaveLength(3)
  })

  it('reports texts for slides that are not in the recap', () => {
    const slides = { month: { title: 'A' }, year: { title: 'B' }, times: { title: 'C' } }
    const { problems } = match({ slides })
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('“year”')
  })

  it('has a sample that fits the sample quotes', () => {
    const customization = parseCustomization(read('../../public/sample-customization.json'))
    const quotes = parseExport(read('../../public/sample-quotes.json'))
    expect(customization.problems).toEqual([])
    expect(matchCustomization(customization, quotes).problems).toEqual([])
  })
})
