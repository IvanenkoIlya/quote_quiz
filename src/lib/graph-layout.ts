export interface Point {
  x: number
  y: number
}

/** Two connected points, by index. */
export interface Link {
  from: number
  to: number
}

const ROUNDS = 45
/** How many ways each point tries to move in a round. */
const DIRECTIONS = 10
/** Angles between neighbors, for circles and spirals to start from. The best result is used. */
const STARTS = [1, 2.4, 3.9, 0.7]

function getDistance(a: Point, b: Point): number {
  // Much faster than Math.hypot(), which matters here.
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2)
}

/** How far a point is from the line between two others. */
export function getDistanceToLine(point: Point, from: Point, to: Point): number {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const along = (point.x - from.x) * dx + (point.y - from.y) * dy
  const part = Math.min(1, Math.max(0, along / Math.max(1e-6, dx * dx + dy * dy)))
  return getDistance(point, { x: from.x + part * dx, y: from.y + part * dy })
}

/**
 * Spreads points over a box: as far apart as possible, with few lines that pass behind someone else,
 * and with whoever has few links close to the ones they're linked to. Points are at least `spacing`
 * apart if there's room. Always gives the same result for the same input.
 *
 * The result is in the middle of the box.
 *
 * With `start`, it begins from those places, so that people stay roughly where they were.
 */
export function layOutGraph(
  count: number,
  links: readonly Link[],
  width: number,
  height: number,
  spacing: number,
  start?: readonly Point[],
): Point[] {
  if (count === 0) return []
  if (count === 1) return [{ x: width / 2, y: height / 2 }]

  const linked = Array.from({ length: count }, () => new Set<number>())
  for (const { from, to } of links) {
    if (from === to) continue
    linked[from]!.add(to)
    linked[to]!.add(from)
  }
  const pairs = linked.flatMap((others, i) =>
    [...others].filter((j) => j > i).map((j) => [i, j] as const),
  )
  // Whoever has the most links gets a place first.
  const order = linked.map((_, i) => i).sort((a, b) => linked[b]!.size - linked[a]!.size || a - b)
  const ideal = Math.sqrt((width * height) / count)
  const clearance = spacing / 2

  /** For a line that passes behind someone it has nothing to do with. */
  function getCoverCost(point: Point, from: Point, to: Point) {
    const distance = getDistanceToLine(point, from, to)
    return distance < clearance ? 1 + 6 * (1 - distance / clearance) : 0
  }

  /** How bad it is for point `i` to be at `place`. */
  function getCost(points: readonly Point[], i: number, place: Point) {
    let cost = 0
    for (let j = 0; j < count; j++) {
      if (j === i) continue
      const distance = Math.max(0.01, getDistance(place, points[j]!))
      cost += (ideal / distance) ** 2
      if (distance < spacing) cost += 20 + 40 * (1 - distance / spacing)
    }
    for (const j of linked[i]!) {
      // Mostly pulls on people with few links. A group in which everyone is linked needs the room.
      const pull = 0.6 + 3.6 / Math.min(linked[i]!.size, linked[j]!.size)
      cost += (pull * getDistance(place, points[j]!)) / ideal
      for (let k = 0; k < count; k++) {
        if (k !== i && k !== j) cost += getCoverCost(points[k]!, place, points[j]!)
      }
    }
    for (const [a, b] of pairs) {
      if (a !== i && b !== i) cost += getCoverCost(place, points[a]!, points[b]!)
    }
    return cost
  }

  /** Moves everyone to better places nearby, in smaller and smaller steps. */
  function improve(points: Point[]) {
    for (let round = 0; round < ROUNDS; round++) {
      const step = (width / 3) * (1 - round / ROUNDS) ** 2 + 0.1
      for (const i of order) {
        const { x, y } = points[i]!
        let lowest = getCost(points, i, points[i]!)
        for (let d = 0; d < DIRECTIONS; d++) {
          // Not the same directions every round.
          const angle = (d / DIRECTIONS + round * 0.063) * 2 * Math.PI
          const place = {
            x: Math.min(width, Math.max(0, x + step * Math.cos(angle))),
            y: Math.min(height, Math.max(0, y + step * Math.sin(angle))),
          }
          const cost = getCost(points, i, place)
          if (cost >= lowest) continue
          lowest = cost
          points[i] = place
        }
      }
    }
    return points
  }

  if (start) return center(improve([...start]), width, height)

  let best: Point[] = []
  let lowest = Infinity
  // Large groups take longer, and gain little from more attempts.
  for (const turn of count > 25 ? STARTS.slice(0, 1) : STARTS) {
    const points: Point[] = []
    order.forEach((i, position) => {
      const reach = Math.sqrt((position + 1) / count)
      points[i] = {
        x: (width / 2) * (1 + reach * Math.cos(position * turn)),
        y: (height / 2) * (1 + reach * Math.sin(position * turn)),
      }
    })
    improve(points)
    const cost = points.reduce((sum, point, i) => sum + getCost(points, i, point), 0)
    if (cost >= lowest) continue
    lowest = cost
    best = points
  }
  return center(best, width, height)
}

/** Moves everyone by the same amount, so that there's as much room on the left as on the right. */
function center(points: readonly Point[], width: number, height: number): Point[] {
  const getShift = (values: number[], size: number) =>
    (size - Math.min(...values) - Math.max(...values)) / 2
  const dx = getShift(
    points.map((point) => point.x),
    width,
  )
  const dy = getShift(
    points.map((point) => point.y),
    height,
  )
  return points.map(({ x, y }) => ({ x: x + dx, y: y + dy }))
}
