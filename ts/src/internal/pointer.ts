/** @module What lies below a pointer. */
import type * as Chart from '../Chart.js'

/** A place in the window, such as an event of a pointer. */
export type Place = { readonly clientX: number; readonly clientY: number }

/**
 * Returns a place of the window in pixels of the chart. CSS can enlarge its
 * element.
 */
export function placeOf(
  stage: Chart.Stage,
  place: Place,
): readonly [x: number, y: number] {
  const { root } = stage
  const { clientX, clientY } = place
  const { left, top, width } = root.getBoundingClientRect()
  const scale = root.clientWidth / width || 1
  return [(clientX - left) * scale, (clientY - top) * scale]
}

/**
 * Returns the places of the shapes below a place of the window, from the top to
 * the bottom.
 */
export function shapesAt(stage: Chart.Stage, place: Place): readonly number[] {
  const { root } = stage
  const { clientX, clientY } = place
  const picture = root.lastElementChild as SVGElement
  // A picture leaves the events to its chart, and the browser then finds no
  // shape in it.
  picture.style.pointerEvents = 'auto'
  const found = (root.getRootNode() as Document).elementsFromPoint(
    clientX,
    clientY,
  )
  picture.style.pointerEvents = 'none'
  return [...picture.children]
    .flatMap((child, i) =>
      found.some((element) => child.contains(element)) ? [i] : [],
    )
    .reverse()
}

/** Returns the place of the item with the least measure. */
export function nearest<item>(
  items: readonly item[],
  measure: (item: item, place: number) => number,
): number {
  const sizes = items.map(measure)
  return sizes.indexOf(sizes.reduce((a, b) => Math.min(a, b), Infinity))
}
