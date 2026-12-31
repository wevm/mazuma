/** @module Words beside a rule. */
import { add, formatOf, type Spot } from './internal/beside.js'
import { keepInside } from './internal/extent.js'
import type { Format } from './internal/numbers.js'
import type { Rect } from './internal/types.js'
import type { Place, Words } from './label.js'
import type { rule } from './marks/rule.js'

/**
 * Writes words at the start of a level rule, or on top of an upright one. Without words, it writes
 * the value of the rule.
 */
export function note(
  words?: string | ((words: Words) => string),
  options: note.Options = {},
): NonNullable<rule.Options['label']> {
  const { format: own, place } = options
  return (scene, { isLevel, row, value = NaN, x1, x2, y1, y2 }, values) => {
    const format = own ?? formatOf(values)
    // A rule at a name has no value.
    const number = Number.isNaN(value) ? '' : format(value, 2)
    const text =
      typeof words === 'function'
        ? words({
            category: '',
            format,
            name: '',
            places: 2,
            row,
            scene,
            value,
          })
        : (words ?? number)
    if (!text) return
    const box: Rect = [
      Math.min(x1, x2),
      Math.min(y1, y2),
      Math.abs(x2 - x1),
      Math.abs(y2 - y1),
    ]
    const spot: Spot = isLevel
      ? { anchor: 'start', isInside: false, x: box[0] + 2, y: y1 - 5 }
      : { anchor: 'middle', isInside: false, x: x1, y: box[1] - 6 }
    const shapes = place?.write(scene, text, spot, box) ?? [
      add(scene, text, spot),
    ]
    for (const shape of shapes)
      if (!place?.isFixed && !shape[1]['transform']) keepInside(scene, shape)
  }
}

export declare namespace note {
  type Options = {
    /** Writes the value. Without it, the value has the format of its axis. */
    readonly format?: Format | undefined
    /** Another place or paint, such as `place({ position: 'right' })`. */
    readonly place?: Place | undefined
  }
}
