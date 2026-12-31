/** @module A smooth line that turns at each point toward the point after the next one. */
import { type Curve, type Point, straight, write } from '../curve.js'

/**
 * Draws a smooth line through the points. It can pass a peak of the data, and `monotone` does not.
 * `tension` goes from 0 to 1, and a line with 1 is straight.
 */
export const cardinal =
  (tension = 0): Curve =>
  (points, isUpright) => {
    // Two points have no bend.
    if (!points[2]) return straight(points, isUpright)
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
