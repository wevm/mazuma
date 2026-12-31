/** @module Dots that become larger with a number. */
import { rangeOf } from './internal/ends.js'
import type { SizeScale } from './internal/types.js'

/**
 * Finds the size of each dot from the numbers of a field. `range` holds the diameters of the
 * smallest and of the largest number in pixels. The area grows with the number, because readers
 * compare areas. A row without a number counts as 0.
 */
export function sizeScale(
  field: string,
  range: readonly [small: number, large: number] = [6, 40],
): SizeScale {
  const [small, large] = range
  return (items) => {
    for (const item of items) {
      const [x, y] = item.fields!
      item.fields = [x, y, field]
      item.size = (item.row[field] ?? 0) as number
    }
    const [least, most] = rangeOf(items.map(({ size }) => size!))
    return ({ size }) => {
      const share = most > least ? (size! - least) / (most - least) : 1
      return Math.sqrt(small * small + (large * large - small * small) * share)
    }
  }
}
