/** @module What a pointer and a key mean, and the shapes of the picture. */
import type * as Chart from '../Chart.js'

/** A place in the window, such as an event of a pointer. */
export type Place = {
  /** Pixels from the left edge of the window. */
  readonly clientX: number
  /** Pixels from the top edge of the window. */
  readonly clientY: number
}

/** Returns the picture of a chart. It is the last child of its element. */
export function pictureOf(stage: Chart.Stage): SVGSVGElement {
  const { root } = stage
  return root.lastElementChild as SVGSVGElement
}

/** Returns the element of a shape by its place in the picture, from 1. */
export function shapeOf(
  stage: Chart.Stage,
  at: number,
): SVGGeometryElement | undefined {
  return pictureOf(stage).children[at] as SVGGeometryElement | undefined
}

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
  const picture = pictureOf(stage)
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

/**
 * Returns where a key leads: to the right, down, to the last position, and to
 * the next page. The other way is -1, and a way that the key does not mean is
 * 0.
 */
export function stepsOf(
  key: string,
): readonly [across: number, down: number, edge: number, page: number] {
  const step = (more: string, less: string) =>
    Number(key === more) - Number(key === less)
  return [
    step('ArrowRight', 'ArrowLeft'),
    step('ArrowDown', 'ArrowUp'),
    step('End', 'Home'),
    step('PageDown', 'PageUp'),
  ]
}

/** Returns the place of the item with the least measure. */
export function nearest<item>(
  items: readonly item[],
  measure: (item: item, place: number) => number,
): number {
  const sizes = items.map(measure)
  return sizes.indexOf(sizes.reduce((a, b) => Math.min(a, b), Infinity))
}
