/** @module Lines that leave each point level, or straight up. They suit ranks and flows. */
import { between, type Curve, write } from '../curve.js'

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

/** Draws a line that is level at each point. */
export const bumpX: Curve = /*#__PURE__*/ bump(true)
/** Draws a line that is upright at each point. */
export const bumpY: Curve = /*#__PURE__*/ bump(false)
