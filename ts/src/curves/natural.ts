/** @module The smooth line with the least bend. */
import { type Curve, type Point, straight, write } from '../curve.js'

/**
 * Returns the two control points after each value on one axis. The second derivative is then
 * continuous, and it is zero at both ends. The Thomas algorithm solves the equations.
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

const draw = (points: readonly Point[], isUpright: boolean): string => {
  // Two points have no bend.
  if (!points[2]) return straight(points, isUpright)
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

/** Draws a smooth line through the points. It can pass a peak of the data. */
export const natural: Curve = /* @__PURE__ */ Object.assign(draw, {
  isWhole: true,
})
