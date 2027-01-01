/** @module The curves of CSS, as functions of the time. */

/**
 * Returns a cubic Bézier curve from 0 to 1, as CSS defines it. It turns a share
 * of the time into a share of the way.
 */
export function bezier(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): (time: number) => number {
  return (time) => {
    const at = (a: number, b: number, t: number) =>
      3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t
    let [low, high] = [0, 1]
    // Each step halves the distance, and 30 steps reach the precision of a
    // pixel.
    for (let i = 0; i < 30; i++) {
      const middle = (low + high) / 2
      if (at(x1, x2, middle) < time) low = middle
      else high = middle
    }
    return at(y1, y2, low)
  }
}

export const ease = /*#__PURE__*/ bezier(0.25, 0.1, 0.25, 1)
export const easeIn = /*#__PURE__*/ bezier(0.42, 0, 1, 1)
export const easeInOut = /*#__PURE__*/ bezier(0.42, 0, 0.58, 1)
export const easeOut = /*#__PURE__*/ bezier(0, 0, 0.58, 1)
