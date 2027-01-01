/** @module The next mark in a direction, and the free space beside a mark. */
import type * as Mode from '../Mode.js'
import type * as Scene from '../Scene.js'
import * as Numbers from './numbers.js'
import { nearest } from './pointer.js'

type Place = readonly [left: number, top: number]

/** The space between a mark and the panel, in pixels. */
const gap = 8
/** The largest number of points that stand for a mark, in each direction. */
const most = 48

/**
 * Returns the next stop in one direction. A near one aside is better than a far
 * one ahead.
 */
export function neighbor(
  stops: readonly Scene.Stop[],
  at: number,
  dx: number,
  dy: number,
): number {
  const { x, y } = stops[at]!
  const far = stops.map((stop) => {
    const ahead = (stop.x - x) * dx + (stop.y - y) * dy
    const aside = Math.abs((stop.x - x) * dy + (stop.y - y) * dx)
    return ahead > 0.5 ? ahead + aside * 4 : Infinity
  })
  const best = nearest(far, (size) => size)
  return far[best] === Infinity ? at : best
}

/**
 * Finds a place in the card for the panel: a side of the active marks, or else
 * the nearest place that covers none of them. Without such a place, it covers
 * as little as possible. `isRight` tells which side has more space, and `first`
 * is the place beside the rim of a circle.
 */
export function roomOf(
  board: Mode.Board,
  stop: Scene.Stop,
  readings: readonly Scene.Reading[],
  isRight: boolean,
  first?: Place,
): Place {
  const { x, y } = stop
  const {
    stage: { root },
    surface: { offsetHeight: high, offsetWidth: wide },
  } = board
  const points = sample(board, readings)
  const [lefts, tops] = [0, 1].map((i) => points.map((point) => point[i]!)) as [
    number[],
    number[],
  ]
  const beside: Place[] = [
    [Math.max(...lefts) + gap, y - high / 2],
    [Math.min(...lefts) - gap - wide, y - high / 2],
  ]
  if (!isRight) beside.reverse()
  const [outer, inner] = beside as [Place, Place]
  const above: Place = [x - wide / 2, Math.min(...tops) - gap - high]
  const below: Place = [x - wide / 2, Math.max(...tops) + gap]
  // The inner side of a circle comes last, because the other marks lie there.
  const sides = first
    ? [first, outer, above, below, inner]
    : [outer, inner, above, below]
  const right = Math.max(0, root.clientWidth - wide)
  const low = Math.max(0, root.clientHeight - high)
  // A place that leaves the card moves back into it, and can then lie on the
  // marks.
  const near = sides.map(([left, top]): Place => [
    Numbers.clamp(left, 0, right),
    Numbers.clamp(top, 0, low),
  ])
  const count = ([left, top]: Place) =>
    points.filter(
      (at) =>
        Math.abs(at[0] - left - wide / 2) < wide / 2 + 2 &&
        Math.abs(at[1] - top - high / 2) < high / 2 + 2,
    ).length
  const free = near.find((place) => !count(place))
  if (free) return free

  const others: Place[] = []
  for (let top = 0; top < low + 6; top += 6)
    for (let left = 0; left < right + 6; left += 6)
      others.push([Math.min(left, right), Math.min(top, low)])
  const far = ([left, top]: Place) =>
    Math.hypot(left + wide / 2 - x, top + high / 2 - y)
  const places = [...near, ...others.sort((a, b) => far(a) - far(b))]
  return places[nearest(places, count)]!
}

/** Returns places that the active marks fill. */
function sample(
  board: Mode.Board,
  readings: readonly Scene.Reading[],
): readonly Place[] {
  const {
    stage: { root },
  } = board
  const picture = root.lastElementChild as SVGSVGElement
  return readings.flatMap(({ shape, x, y }) => {
    const points: Place[] = [[x, y]]
    if (!shape) return points
    const mark = picture.children[shape] as SVGGeometryElement
    const box = mark.getBBox()
    const point = picture.createSVGPoint()
    const [columns, rows] = [box.width, box.height].map((size) =>
      Numbers.clamp(Math.ceil(size / 3), 1, most),
    ) as [number, number]
    for (let row = 0; row <= rows; row++)
      for (let column = 0; column <= columns; column++) {
        point.x = box.x + (box.width * column) / columns
        point.y = box.y + (box.height * row) / rows
        if (mark.isPointInFill?.(point) ?? true) points.push([point.x, point.y])
      }
    return points
  })
}
