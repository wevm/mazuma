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

/**
 * Joins the points with straight lines.
 *
 * @example
 * ```ts
 * import { Chart, Curve, Line } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { day: 'Mon', visits: 1204 },
 *     { day: 'Tue', visits: 1377 },
 *     { day: 'Wed', visits: 1291 },
 *   ],
 *   marks: [Line.create({ curve: Curve.straight, x: 'day', y: 'visits' })],
 * })
 * ```
 *
 * @param points - The points in pixels.
 * @returns The outline as a path of SVG.
 */
export function straight(points: readonly Point[]): string {
  return points.map((point, i) => write(i ? 'L' : 'M', point)).join('')
}

/**
 * Draws a smooth line that never passes a peak or a valley of the data. A line
 * and an area have it without a choice. See Steffen, "A Simple Method for
 * Monotonic Interpolation in One Dimension", 1990.
 *
 * @example
 * ```ts
 * import { Chart, Curve, Line } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { day: 'Mon', visits: 1204 },
 *     { day: 'Tue', visits: 1377 },
 *     { day: 'Wed', visits: 1291 },
 *   ],
 *   marks: [Line.create({ curve: Curve.monotone, x: 'day', y: 'visits' })],
 * })
 * ```
 *
 * @param points - The points in pixels.
 * @param isUpright - Whether the points run down the plot.
 * @returns The outline as a path of SVG.
 */
export function monotone(points: readonly Point[], isUpright: boolean): string {
  // Two points have no bend.
  if (!points[2]) return straight(points)
  const turn = ([x, y]: Point): Point => (isUpright ? [y, x] : [x, y])
  const level = points.map(turn)
  /** The way from the point before each one: its width and its slope. */
  const ways = level.map(([x, y], i) => {
    const [left, top] = level[i - 1] ?? [x, y]
    return [x - left, ratio(y - top, x - left)] as const
  })
  /** The slope at each point between two others. */
  const slopes = ways.map(([wide, slope], i) => {
    const way = ways[i + 1]
    if (!i || !way) return undefined
    const [next, after] = way
    const mean = ratio(slope * next + after * wide, wide + next)
    const least = Math.min(
      Math.abs(slope),
      Math.abs(after),
      0.5 * Math.abs(mean),
    )
    return (Math.sign(slope) + Math.sign(after)) * least
  })
  return points
    .map((to, i) => {
      const from = points[i - 1]
      if (!from) return write('M', to)
      const [left, top] = turn(from)
      const [x, y] = turn(to)
      const third = (x - left) / 3
      const slope = ratio(y - top, x - left)
      const before = slopes[i - 1]
      const after = slopes[i]
      // An end of the line has one way alone, and the slope of its neighbor.
      const start = before ?? (3 * slope - (after ?? 0)) / 2
      const end = after ?? (3 * slope - (before ?? 0)) / 2
      return write(
        'C',
        turn([left + third, top + third * start]),
        turn([x - third, y - third * end]),
        to,
      )
    })
    .join('')
}

/**
 * Draws steps that change halfway between two points.
 *
 * @example
 * ```ts
 * import { Chart, Curve, Line } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { hour: '09:00', online: 212 },
 *     { hour: '10:00', online: 348 },
 *     { hour: '11:00', online: 305 },
 *   ],
 *   marks: [Line.create({ curve: Curve.step, x: 'hour', y: 'online' })],
 * })
 * ```
 */
export const step: Curve = /*#__PURE__*/ stepAt(0.5)

/**
 * Draws steps that change at the next point. Each value holds until then.
 *
 * @example
 * ```ts
 * import { Chart, Curve, Line } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { hour: '09:00', online: 212 },
 *     { hour: '10:00', online: 348 },
 *     { hour: '11:00', online: 305 },
 *   ],
 *   marks: [Line.create({ curve: Curve.stepAfter, x: 'hour', y: 'online' })],
 * })
 * ```
 */
export const stepAfter: Curve = /*#__PURE__*/ stepAt(1)

/**
 * Draws steps that change right after a point. Each value holds from the last
 * point on.
 *
 * @example
 * ```ts
 * import { Chart, Curve, Line } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { hour: '09:00', online: 212 },
 *     { hour: '10:00', online: 348 },
 *     { hour: '11:00', online: 305 },
 *   ],
 *   marks: [Line.create({ curve: Curve.stepBefore, x: 'hour', y: 'online' })],
 * })
 * ```
 */
export const stepBefore: Curve = /*#__PURE__*/ stepAt(0)

/**
 * Draws a smooth line near the points, from the first one to the last one.
 *
 * @example
 * ```ts
 * import { Chart, Curve, Line } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { day: 'Mon', visits: 1204 },
 *     { day: 'Tue', visits: 1377 },
 *     { day: 'Wed', visits: 1291 },
 *   ],
 *   marks: [Line.create({ curve: Curve.basis, x: 'day', y: 'visits' })],
 * })
 * ```
 */
export const basis: Curve = /*#__PURE__*/ Object.assign(
  (points: readonly Point[]) =>
    points[2]
      ? straight(startOf(points)) +
        spline(reach(points)) +
        write('L', ...points.slice(-1))
      : straight(points),
  {
    ends: (points: readonly Point[]) =>
      points[2]
        ? [...startOf(points), ...means(reach(points)), ...points.slice(-1)]
        : points,
    isWhole: true,
  },
)

/**
 * Draws a smooth line around its points, back to its start.
 *
 * @example
 * ```ts
 * import { Chart, Curve, Line } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { day: 'Mon', visits: 1204 },
 *     { day: 'Tue', visits: 1377 },
 *     { day: 'Wed', visits: 1291 },
 *   ],
 *   marks: [Line.create({ curve: Curve.basisClosed, x: 'day', y: 'visits' })],
 * })
 * ```
 */
export const basisClosed: Curve = /*#__PURE__*/ Object.assign(
  (points: readonly Point[]) =>
    points[2]
      ? `${write('M', ...means(points.slice(0, 3)))}${spline(around(points))}Z`
      : `${straight(points)}Z`,
  {
    ends: (points: readonly Point[]) =>
      points[2]
        ? [...means(points.slice(0, 3)), ...means(around(points))]
        : points,
    isWhole: true,
  },
)

/**
 * Draws a smooth line without its two ends. Two points have no line.
 *
 * @example
 * ```ts
 * import { Chart, Curve, Line } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { day: 'Mon', visits: 1204 },
 *     { day: 'Tue', visits: 1377 },
 *     { day: 'Wed', visits: 1291 },
 *     { day: 'Thu', visits: 1420 },
 *   ],
 *   marks: [Line.create({ curve: Curve.basisOpen, x: 'day', y: 'visits' })],
 * })
 * ```
 */
export const basisOpen: Curve = /*#__PURE__*/ Object.assign(
  (points: readonly Point[]) =>
    points[2]
      ? write('M', ...means(points.slice(0, 3))) + spline(points.slice(1))
      : '',
  { ends: means, isWhole: true },
)

/**
 * Draws a line that is level at each point.
 *
 * @example
 * ```ts
 * import { Chart, Curve, Line } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *     { month: 'Mar', revenue: 52300 },
 *   ],
 *   marks: [Line.create({ curve: Curve.bumpX, x: 'month', y: 'revenue' })],
 * })
 * ```
 */
export const bumpX: Curve = /*#__PURE__*/ bump(true)

/**
 * Draws a line that is upright at each point. It suits a chart with
 * `Axes.level`.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Curve, Line } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: Axes.level(),
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *     { month: 'Mar', revenue: 52300 },
 *   ],
 *   marks: [Line.create({ curve: Curve.bumpY, x: 'revenue', y: 'month' })],
 * })
 * ```
 */
export const bumpY: Curve = /*#__PURE__*/ bump(false)

/**
 * Draws a smooth line through the points. It can pass a peak of the data, and
 * `Curve.monotone` does not.
 *
 * @example
 * ```ts
 * import { Chart, Curve, Line } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { day: 'Mon', visits: 1204 },
 *     { day: 'Tue', visits: 1377 },
 *     { day: 'Wed', visits: 1291 },
 *   ],
 *   marks: [
 *     Line.create({ curve: Curve.cardinal(0.5), x: 'day', y: 'visits' }),
 *   ],
 * })
 * ```
 *
 * @param tension - How tight the line is, from 0 to 1. A line with 1 is
 * straight.
 * @returns A curve for `curve` of a line or of an area.
 */
export function cardinal(tension = 0): Curve {
  return (points) => {
    // Two points have no bend.
    if (!points[2]) return straight(points)
    const share = (1 - tension) / 6
    /** Moves a point in the direction from one point to another. */
    const pull = ([x, y]: Point, from: Point, to: Point): Point => [
      x + share * (to[0] - from[0]),
      y + share * (to[1] - from[1]),
    ]
    return join(points, (from, to, i) =>
      write(
        'C',
        pull(from, points[i - 2] ?? to, to),
        pull(to, points[i + 1] ?? from, from),
        to,
      ),
    )
  }
}

/**
 * Joins the points with straight lines, and the last one with the first one.
 *
 * @example
 * ```ts
 * import { Chart, Curve, Line } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { day: 'Mon', visits: 1204 },
 *     { day: 'Tue', visits: 1377 },
 *     { day: 'Wed', visits: 1291 },
 *   ],
 *   marks: [
 *     Line.create({ curve: Curve.straightClosed, x: 'day', y: 'visits' }),
 *   ],
 * })
 * ```
 */
export const straightClosed: Curve = /*#__PURE__*/ Object.assign(
  (points: readonly Point[]) => `${straight(points)}Z`,
  { isWhole: true },
)

/**
 * Draws a smooth line through the points, without a sudden change of its bend.
 * It can pass a peak of the data.
 *
 * @example
 * ```ts
 * import { Chart, Curve, Line } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { day: 'Mon', visits: 1204 },
 *     { day: 'Tue', visits: 1377 },
 *     { day: 'Wed', visits: 1291 },
 *   ],
 *   marks: [Line.create({ curve: Curve.natural, x: 'day', y: 'visits' })],
 * })
 * ```
 */
export const natural: Curve = /*#__PURE__*/ Object.assign(drawNatural, {
  isWhole: true,
})

/** Starts at the first point, and draws one command to each next point. */
function join(
  points: readonly Point[],
  draw: (from: Point, to: Point, i: number) => string,
): string {
  return points
    .map((to, i) => {
      const from = points[i - 1]
      return from ? draw(from, to, i) : write('M', to)
    })
    .join('')
}

/** Returns a quotient. Two points at one position have no slope. */
function ratio(over: number, under: number): number {
  return under && over / under
}

/** Draws steps. `share` is the place of each step between two points. */
function stepAt(share: number): Curve {
  const ends = (points: readonly Point[], isUpright: boolean) => [
    ...points.flatMap((to, i): readonly Point[] => {
      const from = points[i - 1]
      if (!from) return [to]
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
    ...points.slice(-1),
  ]
  return Object.assign(
    (points: readonly Point[], isUpright: boolean) =>
      straight(ends(points, isUpright)),
    { ends },
  )
}

/**
 * Returns the place that each point with two neighbors pulls the line to. The
 * list has two places fewer than points.
 */
function means(points: readonly Point[]): readonly Point[] {
  return points.flatMap((to, i) => {
    const [from, middle] = [points[i - 2], points[i - 1]]
    return from && middle ? [meanOf(from, middle, to)] : []
  })
}

function meanOf(a: Point, b: Point, c: Point): Point {
  return [(a[0] + 4 * b[0] + c[0]) / 6, (a[1] + 4 * b[1] + c[1]) / 6]
}

/** Joins the places of the points after the first one. */
function spline(points: readonly Point[]): string {
  return points
    .map((to, i) => {
      const [from, middle] = [points[i - 2], points[i - 1]]
      if (!from || !middle) return ''
      return write(
        'C',
        between(from, middle, 1 / 3),
        between(from, middle, 2 / 3),
        meanOf(from, middle, to),
      )
    })
    .join('')
}

/** Repeats the last point, so that the line reaches it. */
function reach(points: readonly Point[]): readonly Point[] {
  return [...points, ...points.slice(-1)]
}

/** Repeats the first points after the last one. */
function around(points: readonly Point[]): readonly Point[] {
  return [...points.slice(1), ...points.slice(0, 3)]
}

/** Returns the first point, and the place where the smooth line starts. */
function startOf(points: readonly Point[]): readonly Point[] {
  const [from, to] = points
  return from && to ? [from, between(from, to, 1 / 6)] : points
}

function bump(isLevel: boolean): Curve {
  return (points) =>
    join(points, (from, to) => {
      const [x, y] = between(from, to, 0.5)
      return isLevel
        ? write('C', [x, from[1]], [x, to[1]], to)
        : write('C', [from[0], y], [to[0], y], to)
    })
}

function drawNatural(points: readonly Point[]): string {
  // Two points have no bend.
  if (!points[2]) return straight(points)
  const across = controlsOf(points.map(([x]) => x))
  const down = controlsOf(points.map(([, y]) => y))
  return join(points, (from, to, i) => {
    const [x1, x2] = across[i - 1] ?? [from[0], to[0]]
    const [y1, y2] = down[i - 1] ?? [from[1], to[1]]
    return write('C', [x1, y1], [x2, y2], to)
  })
}

/**
 * Returns the two control points after each value on one axis. The second
 * derivative is then continuous, and it is zero at both ends. The Thomas
 * algorithm solves the equations.
 */
function controlsOf(
  values: readonly number[],
): readonly (readonly [number, number])[] {
  /** The factor of the diagonal and the right side of each equation. */
  const rows: [under: number, right: number][] = []
  let [under, right] = [1, 0]
  for (const [i, value] of values.entries()) {
    const after = values[i + 1]
    if (after === undefined) break
    let [side, middle, own, next] = [1, 4, 4, 2]
    if (!i) [side, middle, own] = [0, 2, 1]
    else if (values[i + 2] === undefined)
      [side, middle, own, next] = [2, 7, 8, 1]
    const share = side / under
    under = middle - share
    right = own * value + next * after - share * right
    rows.push([under, right])
  }
  // From the last equation on, each one gives the first control point.
  let next: number | undefined
  return rows
    .reverse()
    .map(([under, right], i): [number, number] => {
      const value = values.at(-1 - i) ?? 0
      const start = (right - (next ?? 0)) / under
      const end = next === undefined ? (value + start) / 2 : 2 * value - next
      next = start
      return [start, end]
    })
    .reverse()
}
