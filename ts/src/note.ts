/** @module Words beside a rule. */
import { writeInside } from './internal/extent.js'
import * as Numbers from './internal/numbers.js'
import * as Text from './internal/text.js'
import type { rule } from './marks/rule.js'

/**
 * Writes words at the start of a level rule, or on top of an upright one. Without words, it writes
 * the value of the rule.
 */
export const note =
  (words?: string): NonNullable<rule.Options['label']> =>
  (scene, { isLevel, value = 0, x1, x2, y1, y2 }, { format = Numbers.fixed, scale, share }) => {
    const { background, label, sizes } = scene.theme
    const type = sizes?.label ?? [11, 13, Text.semibold, { 'font-weight': 600 }]
    // The patterns of these axes write shares and dates, and no value.
    const text = words ?? (share || scale.unit ? Numbers.fixed : format)(value, 2)
    const x = isLevel ? Math.min(x1, x2) + 2 : x1
    const y = isLevel ? y1 - 5 : Math.min(y1, y2) - 6
    writeInside(scene, text, x, y, type, {
      'text-anchor': isLevel ? undefined : 'middle',
      'stroke-width': 3,
      'stroke-linejoin': 'round',
      'paint-order': 'stroke',
      stroke: background,
      fill: label,
    })
  }
