/** @module Colors that become stronger with a number. */
import { rangeOf } from './internal/ends.js'
import { clamp } from './internal/numbers.js'
import { mix } from './internal/paint.js'
import type { ColorScale } from './internal/types.js'

/**
 * Colors cells and dots by the numbers of a field. The smallest number is almost as pale as the
 * card, and the largest one has the whole color of the series. A row without a number is gray.
 */
export function colorScale(field: string): ColorScale {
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
        const strength = 0.12 + clamp(share, 0, 1) * 0.88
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
