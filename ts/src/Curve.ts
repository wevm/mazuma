/** @module Lines through points. The curves match those of d3-shape. */
import { between, write } from './internal/path.js'
import type { Point } from './internal/path.js'

/**
 * Returns the outline of a line, as a path of SVG. `isUpright` states that the
 * points run down the plot.
 */
export type Curve = {
  (points: readonly Point[], isUpright: boolean): string
  /**
   * Returns the ends of the parts of the outline. Without it, they are the
   * points.
   */
  readonly ends?:
    | ((points: readonly Point[], isUpright: boolean) => readonly Point[])
    | undefined
  /**
   * Whether one point changes the whole line. A part of the line then needs
   * every point.
   */
  readonly isWhole?: boolean | undefined
}

/** Joins the points with straight lines. */
export function straight(points: readonly Point[]): string {
  return points.map((point, i) => write(i ? 'L' : 'M', point)).join('')
}

/**
 * Draws a smooth line that never passes a peak or a valley of the data. See
 * Steffen, "A Simple Method for Monotonic Interpolation in One Dimension",
 * 1990.
 */
export function monotone(points: readonly Point[], isUpright: boolean): string {
  // Two points have no bend.
  if (!points[2]) return straight(points)
  // A curve that runs down the plot is a level curve on its side.
  const turn = ([x, y]: Point): Point => (isUpright ? [y, x] : [x, y])
  const level = points.map(turn)
  /** The way from the point before each one: its width and its slope. */
  const ways = level.map(([x, y], i) => {
    const [left, top] = level[i - 1] ?? [x, y]
    return [x - left, ratio(y - top, x - left)] as const
  })
  const slopes = ways.map(([wide, slope], i) => {
    const [next, after] = ways[i + 1] ?? [0, 0]
    const mean = ratio(slope * next + after * wide, wide + next)
    const least = Math.min(
      Math.abs(slope),
      Math.abs(after),
      0.5 * Math.abs(mean),
    )
    return (Math.sign(slope) + Math.sign(after)) * least
  })
  const last = slopes.length - 1
  slopes[0] = (3 * ways[1]![1] - slopes[1]!) / 2
  slopes[last] = (3 * ways[last]![1] - slopes[last - 1]!) / 2
  return level
    .map(([x, y], i) => {
      if (!i) return write('M', points[0]!)
      const [left, top] = level[i - 1]!
      const third = (x - left) / 3
      const a = turn([left + third, top + third * slopes[i - 1]!])
      const b = turn([x - third, y - third * slopes[i]!])
      return write('C', a, b, points[i]!)
    })
    .join('')
}

export const step: Curve = /*#__PURE__*/ stepAt(0.5)
export const stepAfter: Curve = /*#__PURE__*/ stepAt(1)
export const stepBefore: Curve = /*#__PURE__*/ stepAt(0)

/** Draws a smooth line between the first point and the last one. */
export const basis: Curve = /*#__PURE__*/ Object.assign(
  (points: readonly Point[], isUpright: boolean) =>
    points[2]
      ? write('M', points[0]!) +
        write('L', first(points)) +
        spline(reach(points)) +
        write('L', points.at(-1)!)
      : straight(points),
  {
    ends: (points: readonly Point[]) =>
      points[2]
        ? [points[0]!, first(points), ...means(reach(points)), points.at(-1)!]
        : points,
    isWhole: true,
  },
)

/** Draws a smooth line around its points, back to its start. */
export const basisClosed: Curve = /*#__PURE__*/ Object.assign(
  (points: readonly Point[], isUpright: boolean) =>
    points[2]
      ? `${write('M', means(points)[0]!)}${spline(around(points))}Z`
      : `${straight(points)}Z`,
  {
    ends: (points: readonly Point[]) =>
      points[2] ? [means(points)[0]!, ...means(around(points))] : points,
    isWhole: true,
  },
)

/** Draws a smooth line without its two ends. Two points have no line. */
export const basisOpen: Curve = /*#__PURE__*/ Object.assign(
  (points: readonly Point[]) =>
    points[2] ? write('M', means(points)[0]!) + spline(points.slice(1)) : '',
  { ends: means, isWhole: true },
)

/** Draws a line that is level at each point. */
export const bumpX: Curve = /*#__PURE__*/ bump(true)
/** Draws a line that is upright at each point. */
export const bumpY: Curve = /*#__PURE__*/ bump(false)

/**
 * Draws a smooth line through the points. It can pass a peak of the data, and
 * `Curve.monotone` does not. `tension` goes from 0 to 1, and a line with 1 is
 * straight.
 */
export function cardinal(tension = 0): Curve {
  return (points, isUpright) => {
    // Two points have no bend.
    if (!points[2]) return straight(points)
    const share = (1 - tension) / 6
    /** Moves a point in the direction from one point to another. */
    const pull = ([x, y]: Point, from: Point, to: Point): Point => [
      x + share * (to[0] - from[0]),
      y + share * (to[1] - from[1]),
    ]
    return points
      .map((to, i) => {
        const from = points[i - 1]
        if (!from) return write('M', to)
        const a = pull(from, points[i - 2] ?? to, to)
        return write('C', a, pull(to, points[i + 1] ?? from, from), to)
      })
      .join('')
  }
}

/**
 * Joins the points with straight lines, and the last one with the first one.
 */
export const straightClosed: Curve = /*#__PURE__*/ Object.assign(
  (points: readonly Point[], isUpright: boolean) => `${straight(points)}Z`,
  { isWhole: true },
)

/** Draws a smooth line through the points. It can pass a peak of the data. */
export const natural: Curve = /*#__PURE__*/ Object.assign(drawNatural, {
  isWhole: true,
})

/** Two points at one position have no slope. */
function ratio(over: number, under: number) {
  return under && over / under
}

/** Draws steps. `share` is the place of each step between two points. */
function stepAt(share: number): Curve {
  const ends: Curve['ends'] = (points, isUpright) => [
    points[0]!,
    ...points.slice(1).flatMap((to, i): readonly Point[] => {
      const from = points[i]!
      const [x, y] = between(from, to, share)
      return isUpright
        ? [
            [from[0], y],
            [to[0], y],
          ]
        : [
            [x, from[1]],
            [x, to[1]],
          ]
    }),
    points.at(-1)!,
  ]
  return Object.assign(
    (points: readonly Point[], isUpright: boolean) =>
      straight(ends(points, isUpright)),
    { ends },
  )
}

/**
 * Returns the place that a point pulls the line to, between its two neighbors.
 */
function mean(a: Point, b: Point, c: Point): Point {
  return [(a[0] + 4 * b[0] + c[0]) / 6, (a[1] + 4 * b[1] + c[1]) / 6]
}

/** Returns the place of each point with two neighbors. */
function means(points: readonly Point[]): readonly Point[] {
  return points.slice(2).map((to, i) => mean(points[i]!, points[i + 1]!, to))
}

/** Joins the places of the points after the first one. */
function spline(points: readonly Point[]): string {
  return means(points)
    .map((to, i) => {
      const [from, next] = [points[i]!, points[i + 1]!]
      return write(
        'C',
        between(from, next, 1 / 3),
        between(from, next, 2 / 3),
        to,
      )
    })
    .join('')
}

/** Repeats the last point, so that the line reaches it. */
function reach(points: readonly Point[]) {
  return [...points, points.at(-1)!]
}
/** Repeats the first points after the last one. */
function around(points: readonly Point[]) {
  return [...points.slice(1), ...points.slice(0, 3)]
}
function first(points: readonly Point[]): Point {
  return between(points[0]!, points[1]!, 1 / 6)
}

function bump(isLevel: boolean): Curve {
  return (points) =>
    points
      .map((to, i) => {
        const from = points[i - 1]
        if (!from) return write('M', to)
        const [x, y] = between(from, to, 0.5)
        return isLevel
          ? write('C', [x, from[1]], [x, to[1]], to)
          : write('C', [from[0], y], [to[0], y], to)
      })
      .join('')
}

/**
 * Returns the two control points after each value on one axis. The second
 * derivative is then continuous, and it is zero at both ends. The Thomas
 * algorithm solves the equations.
 */
function controlsOf(
  values: readonly number[],
): readonly (readonly [number, number])[] {
  const last = values.length - 2
  /** The factors of the diagonal, and the right sides. */
  const under = [2]
  const right = [values[0]! + 2 * values[1]!]
  for (let i = 1; i <= last; i++) {
    const [side, middle, own, next] = i < last ? [1, 4, 4, 2] : [2, 7, 8, 1]
    const share = side! / under[i - 1]!
    under[i] = middle! - share
    right[i] =
      own! * values[i]! + next! * values[i + 1]! - share * right[i - 1]!
  }
  // Each right side becomes the first control point.
  right[last]! /= under[last]!
  for (let i = last - 1; i >= 0; i--)
    right[i] = (right[i]! - right[i + 1]!) / under[i]!
  return right.map((a, i) => [
    a,
    i < last ? 2 * values[i + 1]! - right[i + 1]! : (values[i + 1]! + a) / 2,
  ])
}

function drawNatural(points: readonly Point[], isUpright: boolean): string {
  // Two points have no bend.
  if (!points[2]) return straight(points)
  const [xs, ys] = [0, 1].map((axis) =>
    controlsOf(points.map((point) => point[axis]!)),
  )
  return points
    .map((to, i) => {
      if (!i) return write('M', to)
      const at = (end: 0 | 1): Point => [xs![i - 1]![end], ys![i - 1]![end]]
      return write('C', at(0), at(1), to)
    })
    .join('')
}
