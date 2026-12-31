import { describe, expect, it } from 'vitest'
import { cutPie, findOthers, getSizes } from './pie'

describe('findOthers', () => {
  it('puts everyone together who has less than 2%', () => {
    expect(findOthers([600, 300, 45, 20, 19, 10, 6])).toBe(4)
    // Someone with a reasonable number of quotes, followed by people with very few.
    expect(findOthers([125, 100, 80, 60, 40, 35, 29, 22, 4, 2, 2])).toBe(8)
  })

  it('never makes that the biggest part of the pie', () => {
    // Everyone has too little, so only the ones with a lot less than the rest go together.
    expect(findOthers([...Array(60).fill(3), ...Array(20).fill(1)])).toBe(60)
    expect(findOthers(Array(60).fill(1))).toBe(60)
  })

  it('leaves everyone alone if there are fewer than two', () => {
    expect(findOthers([60, 39, 1])).toBe(3)
    expect(findOthers([50, 50])).toBe(2)
    expect(findOthers([4])).toBe(1)
    expect(findOthers([])).toBe(0)
  })
})

describe('getSizes', () => {
  it('draws the others as 5% of the circle if they have more', () => {
    const sizes = getSizes([50, 26, 4, 4, 4, 4, 4, 4], 2)
    expect(sizes.slice(0, 2)).toEqual([50, 26])
    expect(cutPie(sizes, 10)[2]!.share).toBeCloseTo(0.05)
  })

  it('draws them as they are if they have less', () => {
    expect(getSizes([60, 37, 2, 1], 2)).toEqual([60, 37, 3])
  })

  it('changes nothing without others', () => {
    expect(getSizes([3, 2, 1], 3)).toEqual([3, 2, 1])
    expect(getSizes([], 0)).toEqual([])
  })
})

describe('cutPie', () => {
  it('gives everyone their share, clockwise from the top', () => {
    const slices = cutPie([2, 1, 1], 10)
    expect(slices.map((slice) => slice.share)).toEqual([0.5, 0.25, 0.25])
    const [right, bottomLeft, topLeft] = slices.map((slice) => slice.direction)
    expect(right!.x).toBeCloseTo(1)
    expect(right!.y).toBeCloseTo(0)
    expect(bottomLeft!.x).toBeLessThan(0)
    expect(bottomLeft!.y).toBeGreaterThan(0)
    expect(topLeft!.x).toBeLessThan(0)
    expect(topLeft!.y).toBeLessThan(0)
  })

  it('starts every slice where the one before it ended', () => {
    const paths = cutPie([5, 3, 1, 1], 10).map((slice) => slice.path)
    const ends = paths.map((path) => {
      const numbers = path.match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number)
      return { start: numbers.slice(2, 4), end: numbers.slice(-2) }
    })
    ends.forEach(({ start }, i) => {
      const { end } = ends.at(i - 1)!
      expect(start[0]).toBeCloseTo(end[0]!)
      expect(start[1]).toBeCloseTo(end[1]!)
    })
  })

  it('draws a whole circle for a single person', () => {
    const [slice] = cutPie([4], 10)
    expect(slice!.share).toBe(1)
    expect(slice!.path).not.toContain('L')
    expect(slice!.path.match(/A/g)).toHaveLength(2)
  })
})
