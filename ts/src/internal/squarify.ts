/** @module Divides a rectangle among sizes. */
import type * as Scene from '../Scene.js'

/**
 * Divides a rectangle among items by their values, in their order. Each row
 * takes items as long as its worst ratio of sides does not grow. See Bruls,
 * Huizing, and van Wijk, "Squarified Treemaps", 2000. The edges lie on whole
 * pixels from the corner, so that they stay sharp.
 */
export function squarify<const item extends { readonly value: number }>(
  items: readonly item[],
  area: Scene.Rect,
  aspect: number,
): readonly (readonly [item: item, box: Scene.Rect])[] {
  const boxes: (readonly [item, Scene.Rect])[] = []
  let total = items.reduce((sum, item) => sum + item.value, 0)
  let [x, y, width, height] = area
  let unit = (width * height) / total
  for (let first = 0; first < items.length;) {
    // Whole pixels take a little from the later rows. The sizes left over then
    // share the rest.
    const left = total > 0 ? (width * height) / total : unit
    if (Math.abs(left / unit - 1) > 0.05) unit = left
    const side = Math.min(width, height)
    const square = side * side * aspect
    let [sum, least, most, best, end] = [0, Infinity, 0, Infinity, first]
    for (; end < items.length; end++) {
      // The condition of the loop keeps the place inside the list.
      const size = items[end]!.value * unit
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
    const thick = side > 0 ? Math.round(sum / side) : 0
    const deep = end === items.length || thick > other ? other : thick
    const row = items.slice(first, end)
    let at = 0
    for (const [i, item] of row.entries()) {
      total -= item.value
      const own =
        deep > 0
          ? Math.min(Math.round((item.value * unit) / deep), side - at)
          : 0
      const long = i + 1 === row.length ? side - at : own
      boxes.push([
        item,
        isLevel ? [x + at, y, long, deep] : [x, y + at, deep, long],
      ])
      at += long
    }
    if (isLevel) [y, height] = [y + deep, height - deep]
    else [x, width] = [x + deep, width - deep]
    first = end
  }
  return boxes
}
