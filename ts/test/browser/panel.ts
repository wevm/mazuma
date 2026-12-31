// Measures the tooltip against the marks that it describes.

import type { Instance } from '@wevm/sanguine'
import { find } from './reader.js'

type Stop = NonNullable<ReturnType<Instance['data']>>['stops'][number]

type Place = { readonly left: number; readonly top: number }

/** The distance between two tested points, in pixels. */
const step = 3

/** Returns the outlines of a stop. A mark without one has a point at each value. */
function read(stop: Stop) {
  const svg = find<SVGSVGElement>('.sanguine>svg')
  const shapes = stop[4].flatMap((value) => {
    const shape = value[6] > 0 && svg.children[value[6]]
    return shape instanceof SVGGeometryElement ? [shape] : []
  })
  return { shapes, svg, values: stop[4] }
}

/**
 * Returns how many tested points of the active marks lie below the panel, how far the panel leaves
 * the card, and whether another place in the card covers none of them.
 */
export function measure(stop: Stop) {
  const { shapes, svg, values } = read(stop)
  const card = svg.getBoundingClientRect()
  const panel = find('.sg-panel').getBoundingClientRect()
  const scale = svg.viewBox.baseVal.width / card.width
  const point = svg.createSVGPoint()

  // The points of the marks, in pixels of the card.
  const points: (readonly [number, number])[] = []
  for (let y = 0; y < card.height; y += step)
    for (let x = 0; x < card.width; x += step) {
      point.x = x * scale
      point.y = y * scale
      if (shapes.some((shape) => shape.isPointInFill(point))) points.push([x, y])
    }
  if (shapes.length === 0) for (const [, , , , x, y] of values) points.push([x / scale, y / scale])

  const count = ({ left, top }: Place) =>
    points.filter(
      ([x, y]) => x > left && x < left + panel.width && y > top && y < top + panel.height,
    ).length
  const own = { left: panel.left - card.left, top: panel.top - card.top }
  const room = { left: card.width - panel.width, top: card.height - panel.height }

  let hasRoom = false
  for (let top = 0; top <= room.top && !hasRoom; top += step)
    for (let left = 0; left <= room.left && !hasRoom; left += step)
      hasRoom = count({ left, top }) === 0
  const outside = Math.max(-own.left, -own.top, own.left - room.left, own.top - room.top)
  return { covered: count(own), hasRoom, outside }
}
