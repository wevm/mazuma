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
  readonly ends?: (points: readonly Point[], isUpright: boolean) => readonly Point[]
}

/** Writes a command with its points. */
const write = (command: string, ...points: readonly Point[]) =>
  command + points.map((point) => point.map(Numbers.px).join(' ')).join(' ')

/** Joins the points with straight lines. */
export const straight: Curve = (points) =>
  points.map((point, i) => write(i ? 'L' : 'M', point)).join('')

/** Two points at one position have no slope. */
const ratio = (over: number, under: number) => (under === 0 ? 0 : over / under)
const sign = (value: number) => (value < 0 ? -1 : 1)

/**
 * Draws a smooth line that never passes a peak or a valley of the data. See Steffen, "A Simple
 * Method for Monotonic Interpolation in One Dimension", 1990.
 */
export const monotone: Curve = (points, isUpright) => {
  // Two points have no bend.
  if (!points[2]) return straight(points, isUpright)
  // A curve that runs down the plot is a level curve on its side.
  const turn = ([x, y]: Point): Point => (isUpright ? [y, x] : [x, y])
  const level = points.map(turn)
  const last = level.length - 1
  const slope = (i: number) => {
    const [from, to] = [level[i]!, level[i + 1]!]
    return ratio(to[1] - from[1], to[0] - from[0])
  }
  const slopes = level.map(([x], i) => {
    if (!i || i === last) return 0
    const [before, after] = [x - level[i - 1]![0], level[i + 1]![0] - x]
    const [s0, s1] = [slope(i - 1), slope(i)]
    const p = ratio(s0 * after + s1 * before, before + after)
    return (sign(s0) + sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p))
  })
  slopes[0] = (3 * slope(0) - slopes[1]!) / 2
  slopes[last] = (3 * slope(last - 1) - slopes[last - 1]!) / 2
  return level.reduce((path, to, i) => {
    if (!i) return write('M', points[0]!)
    const from = level[i - 1]!
    const third = (to[0] - from[0]) / 3
    const a: Point = [from[0] + third, from[1] + third * slopes[i - 1]!]
    const b: Point = [to[0] - third, to[1] - third * slopes[i]!]
    return path + write('C', turn(a), turn(b), turn(to))
  }, '')
}

/** Draws steps. `share` is the place of each step between two points. */
const stepAt = (share: number): Curve => {
  const ends: Curve['ends'] = (points, isUpright) => [
    points[0]!,
    ...points.slice(1).flatMap((to, i): readonly Point[] => {
      const from = points[i]!
      const [x, y] = [0, 1].map((axis) => from[axis]! + (to[axis]! - from[axis]!) * share)
      return isUpright ? [[from[0], y!], [to[0], y!]] : [[x!, from[1]], [x!, to[1]]]
    }),
    points.at(-1)!,
  ]
  return Object.assign(
    (points: readonly Point[], isUpright: boolean) => straight(ends(points, isUpright), isUpright),
    { ends },
  )
}

export const step: Curve = /* @__PURE__ */ stepAt(0.5)
export const stepAfter: Curve = /* @__PURE__ */ stepAt(1)
export const stepBefore: Curve = /* @__PURE__ */ stepAt(0)
