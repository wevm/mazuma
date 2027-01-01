// Reads outlines from SVG, and measures how far two of them lie apart.

export type Point = readonly [x: number, y: number]

/** An outline as points that lie close to each other. */
export type Outline = readonly Point[]

/** The largest distance between two neighbors of an outline, in pixels. */
const step = 2

const at = (a: Point, b: Point, share: number): Point => [
  a[0] + (b[0] - a[0]) * share,
  a[1] + (b[1] - a[1]) * share,
]

function line(from: Point, to: Point): Point[] {
  const count = Math.max(
    1,
    Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / step),
  )
  return Array.from({ length: count + 1 }, (_, i) => at(from, to, i / count))
}

function cubic(points: readonly [Point, Point, Point, Point]): Point[] {
  const [a, b, c, d] = points
  // The speed along the curve is three times the longest side at most, so no
  // step is too long.
  const sides = [a, b, c].map((p, i) => {
    const next = points[i + 1]!
    return Math.hypot(next[0] - p[0], next[1] - p[1])
  })
  const count = Math.max(1, Math.ceil((3 * Math.max(...sides)) / step))
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count
    const [ab, bc, cd] = [at(a, b, t), at(b, c, t), at(c, d, t)]
    return at(at(ab, bc, t), at(bc, cd, t), t)
  })
}

type Arc = {
  readonly from: Point
  readonly isLarge: boolean
  readonly isSweep: boolean
  readonly radius: number
  readonly to: Point
}

/**
 * Follows the conversion from the end points of an arc to its center in SVG 2,
 * appendix B.2.4.
 */
function arc({ from, isLarge, isSweep, radius, to }: Arc): Point[] {
  const half: Point = [(from[0] - to[0]) / 2, (from[1] - to[1]) / 2]
  const distance = Math.hypot(...half)
  if (distance === 0 || radius === 0) return [from, to]
  const r = Math.max(radius, distance)
  const far = Math.sqrt(Math.max(0, r * r - distance * distance)) / distance
  const sign = isLarge === isSweep ? -1 : 1
  const middle = at(from, to, 0.5)
  const center: Point = [
    middle[0] + sign * far * half[1],
    middle[1] - sign * far * half[0],
  ]
  const start = Math.atan2(from[1] - center[1], from[0] - center[0])
  let turn = Math.atan2(to[1] - center[1], to[0] - center[0]) - start
  if (isSweep && turn < 0) turn += Math.PI * 2
  if (!isSweep && turn > 0) turn -= Math.PI * 2
  const count = Math.max(1, Math.ceil((Math.abs(turn) * r) / step))
  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = start + (turn * i) / count
    return [center[0] + r * Math.cos(angle), center[1] + r * Math.sin(angle)]
  })
}

/**
 * Reads the path data of SVG. A whole ring that is one arc has a line between
 * its two circles, and that line shows no edge. The outline leaves it out.
 */
export function read(d: string): Outline {
  const points: Point[] = []
  const lines: Point[][] = []
  let isRing = false
  let from: Point = [0, 0]
  let first: Point = [0, 0]
  for (const [, command = '', rest = ''] of d.matchAll(
    /([a-df-zA-DF-Z])([^a-df-zA-DF-Z]*)/g,
  )) {
    const numbers = (rest.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number)
    const kind = command.toUpperCase()
    const [dx, dy] = command === kind ? [0, 0] : from
    const size = { A: 7, C: 6, H: 1, L: 2, M: 2, V: 1, Z: 0 }[kind]
    if (size === undefined) throw new Error(`The path holds ${command}.`)
    if (kind === 'Z') {
      lines.push(line(from, first))
      from = first
    }
    for (let i = 0; size > 0 && i + size <= numbers.length; i += size) {
      const n = numbers.slice(i, i + size)
      const last: Point = [(n[size - 2] ?? 0) + dx, (n[size - 1] ?? 0) + dy]
      const end: Point =
        kind === 'H'
          ? [n[0]! + dx, from[1]]
          : kind === 'V'
            ? [from[0], n[0]! + dy]
            : last
      if (kind === 'M') first = end
      else if (kind === 'A') {
        const isLarge = n[3] === 1
        const radius = n[0]!
        const isWhole =
          isLarge && Math.hypot(end[0] - from[0], end[1] - from[1]) < 0.05
        // Recharts starts a whole ring on the right of its center. In a small
        // ring, its rounding puts both ends of the arc on one point.
        if (isWhole) points.push(...circle([from[0] - radius, from[1], radius]))
        else
          points.push(
            ...arc({ from, isLarge, isSweep: n[4] === 1, radius, to: end }),
          )
        isRing ||= isWhole
      } else if (kind === 'C') {
        const [a, b]: [Point, Point] = [
          [n[0]! + dx, n[1]! + dy],
          [n[2]! + dx, n[3]! + dy],
        ]
        points.push(...cubic([from, a, b, end]))
      } else lines.push(line(from, end))
      from = end
    }
  }
  return isRing ? points : [...points, ...lines.flat()]
}

export function rectangle(box: readonly number[]): Outline {
  const [x = 0, y = 0, width = 0, height = 0] = box
  return read(`M${x} ${y}h${width}v${height}h${-width}Z`)
}

export function circle(numbers: readonly number[]): Outline {
  const [x = 0, y = 0, r = 0] = numbers
  return read(
    `M${x - r} ${y}A${r} ${r} 0 0 1 ${x + r} ${y}A${r} ${r} 0 0 1 ${x - r} ${y}`,
  )
}

export function segment(numbers: readonly number[]): Outline {
  const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = numbers
  return line([x1, y1], [x2, y2])
}

/** Returns the distance from a point to the nearest part of an outline. */
export function reach(point: Point, outline: Outline): number {
  let least = Number.POSITIVE_INFINITY
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i]!
    const b = outline[i + 1] ?? a
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
    const length = dx * dx + dy * dy
    // Points of two parts of the outline follow each other in the list, and no
    // line joins them.
    const isJoined = length > 0 && length <= (step * 1.01) ** 2
    const along =
      ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / (length || 1)
    const share = isJoined ? Math.max(0, Math.min(1, along)) : 0
    least = Math.min(
      least,
      Math.hypot(a[0] + dx * share - point[0], a[1] + dy * share - point[1]),
    )
  }
  return least
}

function box(outline: Outline): readonly [number, number, number, number] {
  const [xs, ys] = [outline.map((p) => p[0]), outline.map((p) => p[1])]
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

/**
 * Returns the largest distance from a point of one outline to the other
 * outline, both ways.
 */
export function distance(a: Outline, b: Outline): number {
  if (a.length === 0 || b.length === 0) return Number.POSITIVE_INFINITY
  const [boxA, boxB] = [box(a), box(b)]
  const apart = Math.max(...boxA.map((side, i) => Math.abs(side - boxB[i]!)))
  if (apart > 20) return apart
  return Math.max(...a.map((p) => reach(p, b)), ...b.map((p) => reach(p, a)))
}
