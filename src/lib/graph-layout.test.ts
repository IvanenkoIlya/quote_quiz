import { describe, expect, it } from 'vitest'
import { getDistanceToLine, layOutGraph, type Link, type Point } from './graph-layout'

const WIDTH = 40
const HEIGHT = 16

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function closest(points: Point[]) {
  return Math.min(...points.flatMap((a, i) => points.slice(i + 1).map((b) => distance(a, b))))
}

describe('layOutGraph', () => {
  it('keeps everyone apart and inside the box, however they are linked', () => {
    for (const count of [2, 3, 7, 20]) {
      const everyone: Link[] = Array.from({ length: count ** 2 }, (_, i) => ({
        from: Math.floor(i / count),
        to: i % count,
      })).filter(({ from, to }) => from < to)
      for (const links of [[], everyone.slice(0, 1), everyone]) {
        const points = layOutGraph(count, links, WIDTH, HEIGHT, 4)
        expect(points).toHaveLength(count)
        for (const { x, y } of points) {
          expect(x).toBeGreaterThanOrEqual(0)
          expect(x).toBeLessThanOrEqual(WIDTH)
          expect(y).toBeGreaterThanOrEqual(0)
          expect(y).toBeLessThanOrEqual(HEIGHT)
        }
        expect(closest(points)).toBeGreaterThan(3.5)
      }
    }
  })

  it('puts linked people closer together', () => {
    // Two groups of three that have nothing to do with each other.
    const pairs = [
      [0, 2],
      [2, 4],
      [0, 4],
      [1, 3],
      [3, 5],
      [1, 5],
    ]
    const links = pairs.map(([from, to]) => ({ from: from!, to: to! }))
    const points = layOutGraph(6, links, WIDTH, HEIGHT, 2)
    const within = Math.max(...pairs.map(([a, b]) => distance(points[a!]!, points[b!]!)))
    const between = [0, 2, 4].flatMap((a) => [1, 3, 5].map((b) => distance(points[a]!, points[b]!)))
    expect(within).toBeLessThan(between.reduce((a, b) => a + b) / between.length)
  })

  describe('with a group that all quoted each other, and some with a single line', () => {
    const links: Link[] = []
    for (let from = 0; from < 9; from++) {
      for (let to = 0; to < from; to++) links.push({ from, to })
    }
    for (let i = 0; i < 6; i++) links.push({ from: i, to: 9 + i })
    const points = layOutGraph(15, links, WIDTH, HEIGHT, 3.8)
    const getLength = ({ from, to }: Link) => distance(points[from]!, points[to]!)

    it('spreads the group over the box', () => {
      const xs = points.slice(0, 9).map((point) => point.x)
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(WIDTH * 0.4)
    })

    it('keeps the others close to who they are linked to', () => {
      for (const link of links.slice(-6)) expect(getLength(link)).toBeLessThan(WIDTH / 5)
    })

    it('draws few lines behind someone else', () => {
      const covered = links.flatMap(({ from, to }) =>
        points.filter(
          (point, i) =>
            i !== from && i !== to && getDistanceToLine(point, points[from]!, points[to]!) < 1.1,
        ),
      )
      expect(covered.length).toBeLessThan(links.length / 10)
    })

    it('gives the same result every time', () => {
      expect(layOutGraph(15, links, WIDTH, HEIGHT, 3.8)).toEqual(points)
    })

    it('can start from given places, without changing them', () => {
      const start = structuredClone(points)
      const moved = layOutGraph(15, links, WIDTH, HEIGHT, 3.8, start)
      expect(start).toEqual(points)
      const average = moved.reduce((sum, p, i) => sum + distance(p, points[i]!), 0) / 15
      expect(average).toBeLessThan(WIDTH / 8)
    })
  })

  it('has nothing to do without people', () => {
    expect(layOutGraph(0, [], WIDTH, HEIGHT, 4)).toEqual([])
  })

  it('puts the result in the middle', () => {
    const links = [
      { from: 0, to: 1 },
      { from: 1, to: 2 },
    ]
    const start = [
      { x: 1, y: 1 },
      { x: 5, y: 2 },
      { x: 9, y: 5 },
    ]
    for (const points of [
      layOutGraph(3, links, WIDTH, HEIGHT, 4),
      layOutGraph(3, links, WIDTH, HEIGHT, 4, start),
    ]) {
      const xs = points.map((point) => point.x)
      const ys = points.map((point) => point.y)
      expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(WIDTH)
      expect(Math.min(...ys) + Math.max(...ys)).toBeCloseTo(HEIGHT)
    }
  })

  it('puts a single person in the middle', () => {
    expect(layOutGraph(1, [], WIDTH, HEIGHT, 4)).toEqual([{ x: 20, y: 8 }])
  })
})
