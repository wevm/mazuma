/** @module Smooth lines that pass near their points. The points between two ends only pull. */
import { between, type Curve, type Point, straight, write } from '../curve.js'

/** Returns the place that a point pulls the line to, between its two neighbors. */
const mean = (a: Point, b: Point, c: Point): Point => [
  (a[0] + 4 * b[0] + c[0]) / 6,
  (a[1] + 4 * b[1] + c[1]) / 6,
]

/** Returns the place of each point with two neighbors. */
const means = (points: readonly Point[]): readonly Point[] =>
  points.slice(2).map((to, i) => mean(points[i]!, points[i + 1]!, to))

/** Joins the places of the points after the first one. */
const spline = (points: readonly Point[]): string =>
  means(points)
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

/** Repeats the last point, so that the line reaches it. */
const reach = (points: readonly Point[]) => [...points, points.at(-1)!]
/** Repeats the first points after the last one. */
const around = (points: readonly Point[]) => [
  ...points.slice(1),
  ...points.slice(0, 3),
]
const first = (points: readonly Point[]): Point =>
  between(points[0]!, points[1]!, 1 / 6)

/** Draws a smooth line between the first point and the last one. */
export const basis: Curve = /* @__PURE__ */ Object.assign(
  (points: readonly Point[], isUpright: boolean) =>
    points[2]
      ? write('M', points[0]!) +
        write('L', first(points)) +
        spline(reach(points)) +
        write('L', points.at(-1)!)
      : straight(points, isUpright),
  {
    ends: (points: readonly Point[]) =>
      points[2]
        ? [points[0]!, first(points), ...means(reach(points)), points.at(-1)!]
        : points,
    isWhole: true,
  },
)

/** Draws a smooth line around its points, back to its start. */
export const basisClosed: Curve = /* @__PURE__ */ Object.assign(
  (points: readonly Point[], isUpright: boolean) =>
    points[2]
      ? `${write('M', means(points)[0]!)}${spline(around(points))}Z`
      : `${straight(points, isUpright)}Z`,
  {
    ends: (points: readonly Point[]) =>
      points[2] ? [means(points)[0]!, ...means(around(points))] : points,
    isWhole: true,
  },
)

/** Draws a smooth line without its two ends. Two points have no line. */
export const basisOpen: Curve = /* @__PURE__ */ Object.assign(
  (points: readonly Point[]) =>
    points[2] ? write('M', means(points)[0]!) + spline(points.slice(1)) : '',
  { ends: means, isWhole: true },
)
