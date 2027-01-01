/** @module How a number becomes the size of a dot. */
import type * as Scene from './Scene.js'
import { rangeOf } from './internal/ends.js'

/**
 * Finds the diameter of each dot in pixels, such as `Size.scale('votes')`. It
 * also names the number behind the diameter for a tooltip.
 */
export type Scale = (
  items: readonly Scene.Entry[],
) => (item: Scene.Entry) => number

/**
 * Finds the size of each dot from the numbers of a field. The area grows with
 * the number, because readers compare areas. A row without a number counts as
 * 0.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Marks, Scale, Size } from 'mazuma'
 *
 * Chart.toSvg({
 *   axes: Axes.create({ x: { scale: Scale.linear } }),
 *   data: [
 *     { price: 45, votes: 78, weight: 84 },
 *     { price: 48, votes: 145, weight: 57 },
 *   ],
 *   marks: [Marks.dot({ size: Size.scale('votes'), x: 'weight', y: 'price' })],
 * })
 * ```
 *
 * @param field - The field with the numbers.
 * @param range - The diameters of the smallest and of the largest number in
 * pixels.
 * @returns A size for `size` of a dot.
 */
export function scale(
  field: string,
  range: readonly [small: number, large: number] = [6, 40],
): Scale {
  const [small, large] = range
  return (items) => {
    for (const item of items) {
      const [x, y] = item.fields ?? ['', '']
      item.fields = [x, y, field]
      item.size = (item.row[field] ?? 0) as number
    }
    const [least, most] = rangeOf(items.map(({ size = 0 }) => size))
    return ({ size = 0 }) => {
      const share = most > least ? (size - least) / (most - least) : 1
      return Math.sqrt(small * small + (large * large - small * small) * share)
    }
  }
}
