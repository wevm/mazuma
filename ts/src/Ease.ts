/** @module The curves of CSS, as functions of the time. */

/**
 * Returns a cubic Bézier curve from 0 to 1, as CSS defines it. It turns a share
 * of the time into a share of the way. A number of `y` outside of 0 to 1 lets
 * the marks pass their goal.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Ease, Motion } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 *   parts: [Motion.create({ curve: Ease.bezier(0.2, 0, 0, 1) })],
 * })
 * ```
 *
 * @param x1 - The time of the first control point, from 0 to 1.
 * @param y1 - The way of the first control point.
 * @param x2 - The time of the second control point, from 0 to 1.
 * @param y2 - The way of the second control point.
 * @returns A function for `curve` of `Motion.create`.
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

/**
 * Starts fast, and ends slowly. It is the curve `ease` of CSS.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Ease, Motion } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 *   parts: [Motion.create({ curve: Ease.ease })],
 * })
 * ```
 */
export const ease = /*#__PURE__*/ bezier(0.25, 0.1, 0.25, 1)

/**
 * Starts slowly. It is the curve `ease-in` of CSS.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Ease, Motion } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 *   parts: [Motion.create({ curve: Ease.easeIn })],
 * })
 * ```
 */
export const easeIn = /*#__PURE__*/ bezier(0.42, 0, 1, 1)

/**
 * Starts and ends slowly. It is the curve `ease-in-out` of CSS.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Ease, Motion } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 *   parts: [Motion.create({ curve: Ease.easeInOut })],
 * })
 * ```
 */
export const easeInOut = /*#__PURE__*/ bezier(0.42, 0, 0.58, 1)

/**
 * Ends slowly. It is the curve `ease-out` of CSS.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Ease, Motion } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 *   parts: [Motion.create({ curve: Ease.easeOut })],
 * })
 * ```
 */
export const easeOut = /*#__PURE__*/ bezier(0, 0, 0.58, 1)
