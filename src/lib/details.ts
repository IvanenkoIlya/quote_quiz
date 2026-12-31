import type { Person, QuizExport, Quote } from '../types/quiz-export'
import { describePeriod } from './calendar'
import { sortByTime } from './quiz'
import { plural, type RankingEntry, type RankingTopic } from './recap'

export interface ListedQuote {
  id: string
  text: string
  /** Who else was involved, and when it was. */
  note: string
}

/** Someone in a picture beside the summary. */
export interface Other {
  person: Person
  /** Replaces the summary while the mouse is on their picture. */
  summary: string
}

export interface EntryDetails {
  /** Which part of the quotes these are. */
  share: string
  /** At most 3. */
  others: Other[]
  /** What the others have to do with it. Null if nobody else does. */
  summary: string | null
  /** Oldest first. */
  quotes: ListedQuote[]
}

/** More pictures would get crowded, and naming more people who are tied says very little. */
const MAX_OTHERS = 3

export function percentage(part: number, whole: number) {
  const percent = Math.round((part / whole) * 100)
  return percent ? `${percent}%` : 'Less than 1%'
}

/** For a list of quotes from different people. */
export function listQuotes(quotes: readonly Quote[], people: readonly Person[]): ListedQuote[] {
  return sortByTime(quotes).map((quote) => {
    const speaker = people.find((person) => person.id === quote.person_id)?.name ?? 'Unknown'
    return { id: quote.id, text: quote.quote, note: `${speaker} • ${describeDate(quote)}` }
  })
}

function describeDate({ timestamp }: Quote) {
  const date = timestamp.slice(0, 10)
  return Number.isNaN(Date.parse(date)) ? 'Date unknown' : describePeriod(date)
}

/**
 * Whoever comes up most, for example "Quoted by Alex & Bea • 2 times each" if the verb is "Quoted
 * by", with pictures of the top 3.
 */
export function findMost(verb: string, ids: (string | null)[], people: readonly Person[]) {
  const ranked = people
    .map((person) => ({ person, count: ids.filter((id) => id === person.id).length }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
  const others = ranked.slice(0, MAX_OTHERS).map(({ person, count }) => ({
    person,
    summary: `${verb} ${person.name} • ${plural(count, 'time')}`,
  }))
  if (!ranked.length) return { others, summary: null }

  const highest = ranked[0]!.count
  const names = ranked.filter(({ count }) => count === highest).map(({ person }) => person.name)
  const times = plural(highest, 'time')
  if (names.length === 1) return { others, summary: others[0]!.summary }
  const who =
    names.length > MAX_OTHERS
      ? `${names.length} people`
      : `${names.slice(0, -1).join(', ')} & ${names.at(-1)}`
  return { others, summary: `${verb} ${who} • ${times} each` }
}

/** The story behind one entry of a ranking, for its full summary page. */
export function describeEntry(
  { people, quotes }: QuizExport,
  topic: RankingTopic,
  { person, quoted }: RankingEntry,
): EntryDetails {
  const said = quotes.filter((quote) => quote.person_id === person.id)
  const added = quotes.filter((quote) => quote.quoted_by_id === person.id)
  const nameOf = (id: string | null) => people.find((other) => other.id === id)?.name ?? 'Unknown'
  const list = (items: Quote[], describe: (quote: Quote) => string) =>
    sortByTime(items).map((quote) => ({
      id: quote.id,
      text: quote.quote,
      note: describe(quote),
    }))

  const isOther = (id: string | null) => id !== null && id !== person.id
  const quotedBy = said.map((quote) => quote.quoted_by_id)

  if (topic === 'quoted') {
    return {
      share: `${percentage(said.length, quotes.length)} of all quotes`,
      ...findMost('Quoted by', quotedBy.filter(isOther), people),
      quotes: list(said, (q) => `Quoted by ${nameOf(q.quoted_by_id)} • ${describeDate(q)}`),
    }
  }

  if (topic === 'added') {
    return {
      share: `${percentage(added.length, quotes.length)} of all quotes`,
      ...findMost('Quoted', added.map((quote) => quote.person_id).filter(isOther), people),
      quotes: list(added, (q) => `${nameOf(q.person_id)} • ${describeDate(q)}`),
    }
  }

  const own = added.filter((quote) => quote.person_id === (quoted ?? person).id)
  const share = `${percentage(own.length, added.length)} of the quotes ${person.name} added`
  const details = { share, quotes: list(own, describeDate) }

  if (quoted) {
    const back = quotedBy.filter((id) => id === quoted.id).length
    const summary = back
      ? `${quoted.name} quoted ${person.name} back ${plural(back, 'time')}`
      : `${quoted.name} never quoted ${person.name} back`
    return { ...details, others: [{ person: quoted, summary }], summary }
  }

  const byOthers = quotedBy.filter(isOther)
  let summary: string | null = null
  if (byOthers.length) summary = `Quoted by others ${plural(byOthers.length, 'time')}`
  // Not if it's unknown who added some of them.
  else if (!quotedBy.includes(null)) summary = 'Never quoted by anyone else'
  return { ...details, others: findMost('Quoted by', byOthers, people).others, summary }
}
