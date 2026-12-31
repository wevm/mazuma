/** @module Lines through points. The curves match those of d3-shape. */
import * as Numbers from './internal/numbers.js'

export type Point = readonly [x: number, y: number]

/**
 * Returns the outline of a line, as a path of SVG. `isUpright` states that the points run down the
 * plot.
 */
export type Curve = {
  (points: readonly Point[], isUpright: boolean): string
  /** Returns the ends of the parts of the outline. Without it, they are the points. */
  readonly ends?: (
    points: readonly Point[],
    isUpright: boolean,
  ) => readonly Point[]
  /** Whether one point changes the whole line. A part of the line then needs every point. */
  readonly isWhole?: boolean
}

/** Writes a command with its points. */
export function write(command: string, ...points: readonly Point[]): string {
  return command + points.flat().map(Numbers.px).join(' ')
}

/** Joins the points with straight lines. */
export function straight(points: readonly Point[]): string {
  return points.map((point, i) => write(i ? 'L' : 'M', point)).join('')
}

/** Two points at one position have no slope. */
function ratio(over: number, under: number) {
  return under && over / under
}

/**
 * Draws a smooth line that never passes a peak or a valley of the data. See Steffen, "A Simple
 * Method for Monotonic Interpolation in One Dimension", 1990.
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

/** Returns the point at a share of the way between two others. */
export function between(from: Point, to: Point, share: number): Point {
  return [
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share,
  ]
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

export const step: Curve = /*#__PURE__*/ stepAt(0.5)
export const stepAfter: Curve = /*#__PURE__*/ stepAt(1)
export const stepBefore: Curve = /*#__PURE__*/ stepAt(0)
