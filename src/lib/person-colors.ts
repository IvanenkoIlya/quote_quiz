import type { Person } from '../types/quiz-export'

/** Everyone's first choice. All of them stand out from the background and from each other. */
export const BASIC_COLORS = [
  '#ef4444', // red
  '#fb8c1e', // orange
  '#fde047', // yellow
  '#a3e635', // lime
  '#16a34a', // green
  '#2dd4bf', // teal
  '#38bdf8', // light blue
  '#3b6cf6', // blue
  '#a855f7', // purple
  '#f472b6', // pink
  '#a8704a', // brown
  '#e5e7eb', // white
]

/** Only used once all the basic colors are taken. */
export const EXTRA_COLORS = [
  '#fda4af', // rose
  '#a3a13a', // olive
  '#a7f3d0', // mint
  '#c4b5fd', // lavender
  '#d01fb4', // magenta
  '#8492a6', // slate
]

/** FNV-1a: turns text into a number that's always the same, but looks random. */
function hash(text: string): number {
  let result = 0x811c9dc5
  for (const character of text) {
    result = Math.imul(result ^ character.codePointAt(0)!, 0x01000193)
  }
  // Mixes the bits some more, because similar short names would end up with similar numbers.
  result = Math.imul(result ^ (result >>> 15), 0x2c1b3c6d)
  return (result ^ (result >>> 13)) >>> 0
}

/**
 * A color for each person's id. It's based on their name, because the ids change from file to file,
 * so people mostly keep their color from year to year. If two people want the same color, the first
 * one alphabetically gets it, and the other one takes the next color that's free.
 *
 * `others` choose after everyone else, so they never change the colors of `people`.
 */
export function pickPersonColors(
  people: readonly Person[],
  others: readonly Person[] = [],
): Map<string, string> {
  const colors = new Map<string, string>()
  const taken = new Set<string>()

  for (const group of [people, others]) {
    const wishes = group
      .map(({ id, name }) => ({ id, name: name.trim().toLowerCase() }))
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
      .map(({ id, name }) => ({ id, wish: hash(name) % BASIC_COLORS.length }))

    // Everyone who can have their own color gets it first, so that others can't take it.
    for (const { id, wish } of wishes) {
      const color = BASIC_COLORS[wish]!
      if (colors.has(id) || taken.has(color)) continue
      colors.set(id, color)
      taken.add(color)
    }
    for (const { id, wish } of wishes) {
      if (colors.has(id)) continue
      const options = [...BASIC_COLORS.slice(wish), ...BASIC_COLORS.slice(0, wish), ...EXTRA_COLORS]
      // With more people than colors, some have to share.
      const color = options.find((option) => !taken.has(option)) ?? options[0]!
      colors.set(id, color)
      taken.add(color)
    }
  }
  return colors
}
