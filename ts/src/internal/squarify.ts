/** @module Divides a rectangle among sizes. */
import type * as Scene from '../Scene.js'

/**
 * Divides a rectangle among sizes, in their order. Each row takes sizes as long
 * as its worst ratio of sides does not grow. See Bruls, Huizing, and van Wijk,
 * "Squarified Treemaps", 2000. The edges lie on whole pixels from the corner,
 * so that they stay sharp.
 */
export function squarify(
  sizes: readonly number[],
  area: Scene.Rect,
  aspect: number,
): readonly Scene.Rect[] {
  const boxes: Scene.Rect[] = []
  let total = sizes.reduce((sum, size) => sum + size, 0)
  let [x, y, width, height] = area
  let unit = (width * height) / total
  for (let first = 0; first < sizes.length;) {
    // Whole pixels take a little from the later rows. The sizes left over then
    // share the rest.
    const left = total > 0 ? (width * height) / total : unit
    if (Math.abs(left / unit - 1) > 0.05) unit = left
    const side = Math.min(width, height)
    const square = side * side * aspect
    let [sum, least, most, best, end] = [0, Infinity, 0, Infinity, first]
    for (; end < sizes.length; end++) {
      const size = sizes[end]! * unit
      const next = sum + size
      const [low, high] = [Math.min(least, size), Math.max(most, size)]
      const score =
        next > 0 && square > 0
          ? Math.max(
              (square * high) / (next * next),
              (next * next) / (square * low),
            )
          : Infinity
      if (end > first && !(score <= best)) break
      ;[sum, least, most, best] = [next, low, high, score]
    }

    // The row lies along the shorter side.
    const isLevel = width <= height
    const other = Math.max(width, height)
    const row = side > 0 ? Math.round(sum / side) : 0
    const deep = end === sizes.length || row > other ? other : row
    let at = 0
    for (let i = first; i < end; i++) {
      total -= sizes[i]!
      const own =
        deep > 0
          ? Math.min(Math.round((sizes[i]! * unit) / deep), side - at)
          : 0
      const long = i + 1 === end ? side - at : own
      boxes.push(isLevel ? [x + at, y, long, deep] : [x, y + at, deep, long])
      at += long
    }
    if (isLevel) [y, height] = [y + deep, height - deep]
    else [x, width] = [x + deep, width - deep]
    first = end
  }
  return boxes
}
