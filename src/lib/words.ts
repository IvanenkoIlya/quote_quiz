import type { Person, Quote } from '../types/quiz-export'

export interface RankedWord {
  word: string
  /** How many quotes it's in. */
  count: number
  /** How many people said it. */
  speakers: number
  /** The word itself, and its plural or singular if that was also used. */
  forms: string[]
  quotes: Quote[]
  /** Words in the same number of quotes share a place. */
  place: number
}

export interface FavoriteWord {
  word: string
  /** How many of their quotes it's in. */
  count: number
  /** How many of everyone's quotes it's in. */
  total: number
  forms: string[]
  quotes: Quote[]
}

export interface Favorites {
  person: Person
  /** From the most used one. */
  words: FavoriteWord[]
}

/** Too common to say anything about a group. Words of one or two letters are always left out. */
const COMMON_WORDS = new Set(
  `about actually after again all almost already also always and another any anyone anything are
  around ask away back bad basically because been before being best better between bit both but came
  can cannot come comes coming could day did does doing done down each else enough even ever every
  everyone everything feel few find first for from fuck fucking full gave get gets getting give
  gives giving goes going gone gonna good got gotta great guess had has have having hear her here
  hers herself him himself his how into isn its itself just keep kind knew know knows last least
  less let like little long look looks lot made make makes making many may maybe mean means might
  mine more most much must myself need needs never new next nice not nothing now off okay old once
  one ones only other others our ours out over own part people please probably put puts putting
  quite rather really right said same saw say saying says see seen she should since some someone
  something sometimes still stop such sure take takes taking tell than that the their theirs them
  themselves then there these they thing things think this those though thought three through time
  times today together told tomorrow too took tried try trying two under until upon use used using
  very wait wanna want wants was way well went were what whatever when where which while who whole
  whom whose why will with within without won work would yeah year years yes yet you your yours
  yourself yourselves`.split(/\s+/),
)

const MIN_QUOTES = 3
/** The same as a part of all quotes, or a big file would have a very long list. */
const MIN_SHARE = 0.0075
/** Otherwise it's one person's catchphrase. */
const MIN_SPEAKERS = 2

/** For someone's favorites. Everyone has lots of words that they only said once. */
const MIN_FAVORITE_QUOTES = 2
const MAX_FAVORITES = 5

const WORD = /[\p{L}\p{N}'’]+/gu

/** Makes different ways to write a word the same. */
function normalize(word: string) {
  return word
    .toLowerCase()
    .replaceAll('’', "'")
    .replace(/^'+|'s$|'+$/g, '')
}

/** Without contractions, because the interesting words never are. */
function findWords(text: string): Set<string> {
  const words = (text.match(WORD) ?? []).map(normalize)
  return new Set(words.filter((word) => /^\p{L}{3,}$/u.test(word) && !COMMON_WORDS.has(word)))
}

/** Splits up a text, to highlight some of its words. Together, the parts are the whole text. */
export function splitByWords(text: string, words: readonly string[]) {
  const parts: { text: string; isMatch: boolean }[] = []
  let end = 0
  for (const match of text.matchAll(WORD)) {
    if (!words.includes(normalize(match[0]))) continue
    if (match.index > end) parts.push({ text: text.slice(end, match.index), isMatch: false })
    parts.push({ text: match[0], isMatch: true })
    end = match.index + match[0].length
  }
  if (end < text.length) parts.push({ text: text.slice(end), isMatch: false })
  return parts
}

/** Finds the quotes with each word. A word and its plural count as the same one. */
function groupByWord(quotes: readonly Quote[]) {
  const uses = new Map<string, { forms: string[]; found: Set<Quote> }>()
  for (const quote of quotes) {
    for (const word of findWords(quote.quote)) {
      const use = uses.get(word) ?? { forms: [word], found: new Set() }
      use.found.add(quote)
      uses.set(word, use)
    }
  }

  for (const [plural, inPlural] of [...uses]) {
    const singular = plural.slice(0, -1)
    const inSingular = uses.get(singular)
    if (!plural.endsWith('s') || !inSingular) continue
    // Goes by the name that's used more.
    const [kept, dropped] =
      inPlural.found.size > inSingular.found.size ? [plural, singular] : [singular, plural]
    uses.set(kept, {
      forms: [...inSingular.forms, ...inPlural.forms],
      found: new Set([...inSingular.found, ...inPlural.found]),
    })
    uses.delete(dropped)
  }
  return [...uses].map(([word, { forms, found }]) => ({ word, forms, quotes: [...found] }))
}

/** The words in the most quotes. */
export function rankWords(quotes: readonly Quote[]): RankedWord[] {
  const minimum = Math.max(MIN_QUOTES, quotes.length * MIN_SHARE)
  const words = groupByWord(quotes)
    .map((entry) => ({
      ...entry,
      count: entry.quotes.length,
      speakers: new Set(entry.quotes.map((quote) => quote.person_id)).size,
    }))
    .filter(({ count, speakers }) => count >= minimum && speakers >= MIN_SPEAKERS)
  return words
    .sort((a, b) => b.count - a.count || b.speakers - a.speakers || a.word.localeCompare(b.word))
    .map((entry) => ({
      ...entry,
      place: 1 + words.filter((other) => other.count > entry.count).length,
    }))
}

/**
 * The words each person said in the most quotes, for everyone who has any, from who said the most.
 * If there's a tie, the words that the others hardly use come first.
 */
export function findFavorites(quotes: readonly Quote[], people: readonly Person[]): Favorites[] {
  const groups = groupByWord(quotes)
  return [...people]
    .sort((a, b) => b.quote_count - a.quote_count)
    .map((person) => ({
      person,
      words: groups
        .map(({ word, forms, quotes }) => {
          const own = quotes.filter((quote) => quote.person_id === person.id)
          return { word, forms, quotes: own, count: own.length, total: quotes.length }
        })
        .filter(({ count }) => count >= MIN_FAVORITE_QUOTES)
        .sort((a, b) => b.count - a.count || a.total - b.total || a.word.localeCompare(b.word))
        .slice(0, MAX_FAVORITES),
    }))
    .filter(({ words }) => words.length)
}
