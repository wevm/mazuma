/** @module What cells and dots share in chart files. */
import { colorScale } from '../color_scale.js'
import type { Lists } from '../internal/spots.js'
import type { Row } from '../internal/types.js'
import { labelOf } from './labels.js'
import { fillOf, lookOf } from './paints.js'
import * as Reader from './reader.js'
import type { Context, Found } from './registry.js'

/** Reads the places, the color, and the paint of a mark. A field with numbers is a color scale. */
export function optionsOf(found: Found, context: Context) {
  const { axis, data, isUpright, own } = found
  const { theme } = context
  const {
    data: rows,
    fill,
    x,
    x1,
    x2,
    y,
    y1,
    y2,
  } = own.value as Lists & Reader.Json
  return {
    axis,
    data: rows === undefined ? undefined : data,
    fill:
      typeof fill === 'string' && isNumeric(data, fill)
        ? colorScale(fill)
        : fillOf(own, theme),
    isUpright,
    label: labelOf(own, data),
    look: lookOf(own, theme),
    name: Reader.text(own, 'name'),
    x,
    x1,
    x2,
    y,
    y1,
    y2,
  }
}

/** Returns whether a column holds numbers and nothing else. Empty cells do not count. */
function isNumeric(rows: readonly Row[], field: string): boolean {
  const cells = rows.map((row) => row[field]).filter((cell) => cell != null)
  return cells.length > 0 && cells.every((cell) => typeof cell === 'number')
}
