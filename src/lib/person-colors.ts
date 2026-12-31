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

/**
 * Colors that are closer than this look too similar. It's just less than the smallest distance
 * between the colors above, so choosing one of those never rules out another one.
 */
const MIN_DISTANCE = 0.09

/** Converts #rrggbb to OKLab, where distances match how different colors look. */
function toOklab(color: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const value = parseInt(color.slice(start, start + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

/** How different two #rrggbb colors look, from 0 to about 1. */
export function colorDistance(one: string, other: string): number {
  const [a, b] = [toOklab(one), toOklab(other)]
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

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
 *
 * `custom` has the colors that were chosen for someone, by id. Nobody else gets those or similar
 * ones, even if that person isn't here, so that everyone has the same color on every page.
 */
export function pickPersonColors(
  people: readonly Person[],
  others: readonly Person[] = [],
  custom: ReadonlyMap<string, string> = new Map(),
): Map<string, string> {
  const colors = new Map<string, string>()
  const taken = new Set(custom.values())
  /** How far each color is from the most similar custom one. */
  const distances = new Map(
    [...BASIC_COLORS, ...EXTRA_COLORS].map((color) => [
      color,
      Math.min(...[...custom.values()].map((other) => colorDistance(color, other))),
    ]),
  )
  const isDistinct = (color: string) => distances.get(color)! >= MIN_DISTANCE
  for (const { id } of [...people, ...others]) {
    const color = custom.get(id)
    if (color) colors.set(id, color)
  }

  for (const group of [people, others]) {
    const wishes = group
      .map(({ id, name }) => ({ id, name: name.trim().toLowerCase() }))
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
      .map(({ id, name }) => ({ id, wish: hash(name) % BASIC_COLORS.length }))

    // Everyone who can have their own color gets it first, so that others can't take it.
    for (const { id, wish } of wishes) {
      const color = BASIC_COLORS[wish]!
      if (colors.has(id) || taken.has(color) || !isDistinct(color)) continue
      colors.set(id, color)
      taken.add(color)
    }
    for (const { id, wish } of wishes) {
      if (colors.has(id)) continue
      const options = [...BASIC_COLORS.slice(wish), ...BASIC_COLORS.slice(0, wish), ...EXTRA_COLORS]
      const free = options.filter((option) => !taken.has(option))
      const color =
        free.find(isDistinct) ??
        // Being similar to a custom color is still better than sharing one.
        free.sort((a, b) => distances.get(b)! - distances.get(a)!)[0] ??
        // With more people than colors, some have to share.
        options.find(isDistinct) ??
        options[0]!
      colors.set(id, color)
      taken.add(color)
    }
  }
  return colors
}
