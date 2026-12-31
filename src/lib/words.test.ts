import { describe, expect, it } from 'vitest'
import { findFavorites, rankWords, splitByWords } from './words'

function make(quotes: [string, string][]) {
  return quotes.map(([person_id, quote], i) => ({
    id: `${i}`,
    person_id,
    quote,
    timestamp: '2026-01-09T00:00:00',
    quoted_by_id: null,
  }))
}

function rank(quotes: [string, string][]) {
  return rankWords(make(quotes)).map(
    ({ word, count, speakers, place }) => `${place}. ${word}: ${count} by ${speakers}`,
  )
}

describe('splitByWords', () => {
  it('finds a word in any form, and keeps the rest of the text', () => {
    const text = 'Ball? *BALLS*, the ball’s football\nball'
    const parts = splitByWords(text, ['ball', 'balls'])
    expect(parts.map((part) => part.text).join('')).toBe(text)
    expect(parts.filter((part) => part.isMatch).map((part) => part.text)).toEqual([
      'Ball',
      'BALLS',
      'ball’s',
      'ball',
    ])
    expect(splitByWords('Hi', [])).toEqual([{ text: 'Hi', isMatch: false }])
  })
})

describe('rankWords', () => {
  it('counts quotes instead of uses, and joins plurals under the more common one', () => {
    expect(
      rank([
        ['A', 'Potatoes! *Potatoes*, potatoes.'],
        ['A', 'The crab’s claws'],
        ['B', 'CRABS'],
        ['B', 'crabs and a crab'],
        ['C', 'crabs, potatoes'],
        ['C', 'potatoes'],
      ]),
    ).toEqual(['1. crabs: 4 by 3', '2. potatoes: 3 by 2'])
  })

  it('leaves out common words, contractions, and what only one person or few quotes had', () => {
    expect(
      rank([
        ...Array<[string, string]>(3).fill(['A', 'catchphrase']),
        ...Array<[string, string]>(3).fill(['A', 'you don’t want this']),
        ...Array<[string, string]>(3).fill(['B', "you don't want this"]),
        ['A', 'rare'],
        ['B', 'rare'],
      ]),
    ).toEqual([])
  })
})

describe('findFavorites', () => {
  it("ranks each person's own words, with rarer ones first in a tie", () => {
    const quotes = make([
      ['A', 'soup, wizard'],
      ['A', 'soups, wizard'],
      ['B', 'soup, goose'],
      ['B', 'soup, goose'],
      ['B', 'soup'],
      ['C', 'soup'],
    ])
    const people = ['C', 'A', 'B'].map((id) => ({
      id,
      name: id,
      aliases: [],
      avatar_url: null,
      quote_count: quotes.filter((quote) => quote.person_id === id).length,
      quotes_added: 0,
    }))
    const favorites = findFavorites(quotes, people)
    expect(
      favorites.map(({ person, words }) => [
        person.name,
        ...words.map(({ word, count, total }) => `${word}: ${count} of ${total}`),
      ]),
    ).toEqual([
      ['B', 'soup: 3 of 6', 'goose: 2 of 2'],
      ['A', 'wizard: 2 of 2', 'soup: 2 of 6'],
    ])
    expect(favorites[1]!.words[1]!.quotes.map(({ quote }) => quote)).toEqual([
      'soup, wizard',
      'soups, wizard',
    ])
  })
})
