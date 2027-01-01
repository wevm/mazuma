/** @module How a number becomes the color of an item. */
import type * as Chart from './Chart.js'
import type * as Scene from './Scene.js'
import type * as Theme from './Theme.js'
import { rangeOf } from './internal/ends.js'
import * as Numbers from './internal/numbers.js'
import { mix } from './internal/paint.js'

/**
 * The colors of the items of a mark, from the smallest number to the largest
 * one.
 */
export type Shades = {
  /** The smallest and the largest number. */
  readonly ends: readonly [least: number, most: number]
  /** The field with the numbers. It names the series. */
  readonly field: string
  /** Returns the color at a share of the scale, from 0 to 1. */
  readonly paint: (
    scene: Scene.Scene,
    paint: Theme.Paint,
    share: number,
  ) => Theme.Paint
  /** Returns the share of a row, or nothing for a row without a number. */
  readonly shareOf: (row: Chart.Row) => number | undefined
}

/** Colors each item by its number, such as `Fill.scale('calls')`. */
export type Scale = (rows: readonly Chart.Row[]) => Shades

/**
 * Colors cells and dots by the numbers of a field. The smallest number is
 * almost as pale as the card, and the largest one has the whole color of the
 * series. A row without a number is gray.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Fill, Marks } from 'mazuma'
 *
 * Chart.toSvg({
 *   axes: Axes.create(),
 *   data: [
 *     { calls: 48, day: 'Mon', hour: '8:00' },
 *     { calls: 61, day: 'Mon', hour: '9:00' },
 *   ],
 *   marks: [Marks.cell({ fill: Fill.scale('calls'), x: 'hour', y: 'day' })],
 * })
 * ```
 *
 * @param field - The field with the numbers.
 * @returns A color for `fill` of a cell or of a dot.
 */
export function scale(field: string): Scale {
  return (rows) => {
    const numbers = rows
      .map((row) => row[field])
      .filter(Number.isFinite) as number[]
    const ends = rangeOf(numbers)
    const [least, most] = ends
    return {
      ends,
      field,
      paint({ theme: { background } }, [light, dark], share) {
        const strength = 0.12 + Numbers.clamp(share, 0, 1) * 0.88
        return [
          mix(background[0], light, strength),
          mix(background[1], dark, strength),
        ]
      },
      shareOf({ [field]: value }) {
        if (!Number.isFinite(value)) return undefined
        return most > least ? ((value as number) - least) / (most - least) : 1
      },
    }
  }
}
