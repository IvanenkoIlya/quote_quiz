import type { Point } from './graph-layout'

export interface Slice {
  /** From 0 to 1. */
  share: number
  /** For an SVG path. The center of the pie is at 0,0. */
  path: string
  /** From the center to the middle of the edge, with a length of 1. */
  direction: Point
}

/** Anyone with less than this share goes with the others. Smaller slices are hard to point at. */
const MIN_SHARE = 0.02
/** The others never have more than this share together. */
const MAX_OTHERS_SHARE = 0.5
/** How much of the circle the slice for others may fill, however large their share is. */
const MAX_OTHERS_SIZE = 0.05

/**
 * Where the slices start that are too small, and go together as "others". The values go from high
 * to low. It's the number of values if there aren't at least two to put together.
 */
export function findOthers(values: readonly number[]): number {
  const total = values.reduce((sum, value) => sum + value, 0)
  // In a big group everyone may have a small slice. Then only the smallest of those go together.
  for (let minimum = MIN_SHARE * total; ; minimum /= 2) {
    const others = values.filter((value) => value < minimum)
    if (others.length < 2) return values.length
    if (others.reduce((sum, value) => sum + value, 0) <= MAX_OTHERS_SHARE * total) {
      return values.length - others.length
    }
  }
}

/**
 * How big to draw each slice, when the ones from `othersStart` on share the last one. That one is
 * kept small, and everyone else fills the rest of the circle in proportion.
 */
export function getSizes(values: readonly number[], othersStart: number): number[] {
  const sum = (some: readonly number[]) => some.reduce((total, value) => total + value, 0)
  const own = values.slice(0, othersStart)
  if (othersStart >= values.length) return own
  const largest = (sum(own) * MAX_OTHERS_SIZE) / (1 - MAX_OTHERS_SIZE)
  return [...own, Math.min(sum(values.slice(othersStart)), largest)]
}

/** Divides a pie, clockwise from the top. */
export function cutPie(values: readonly number[], radius: number): Slice[] {
  const total = values.reduce((sum, value) => sum + value, 0)
  let before = 0
  return values.map((value) => {
    const getDirection = (amount: number): Point => {
      const angle = (amount / total) * 2 * Math.PI
      return { x: Math.sin(angle), y: -Math.cos(angle) }
    }
    const share = value / total
    const [start, middle, end] = [0, value / 2, value].map((part) => getDirection(before + part))
    before += value
    // In two arcs, because a single one can't go all the way around.
    const arc = ({ x, y }: Point) => `A${radius} ${radius} 0 0 1 ${x * radius} ${y * radius}`
    // Someone with everything has no edges to the center.
    const from = share === 1 ? 'M' : 'M0 0L'
    return {
      share,
      path: `${from}${start!.x * radius} ${start!.y * radius}${arc(middle!)}${arc(end!)}Z`,
      direction: middle!,
    }
  })
}
